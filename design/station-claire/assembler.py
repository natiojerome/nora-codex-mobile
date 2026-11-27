"""Package static UI screenshots without altering their pixels. Standard library only."""
from pathlib import Path
from collections import OrderedDict
import json, struct, zlib, zipfile, hashlib

ROOT = Path(__file__).resolve().parent
inventory = json.loads((ROOT / 'inventaire.json').read_text())
report = json.loads((ROOT / 'verification-rendu.json').read_text())
screens = inventory['screens']
by_id = {s['id']: s for s in screens}
groups = OrderedDict()
for s in screens:
    groups.setdefault(s['domain'], []).append(s)
for s, verification in zip(screens, report['screens']):
    assert s['id'] == verification['id']
    s['image'] = verification['file']
    s['continuation'] = verification.get('continuation')

def png_stream(path):
    data = path.read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    pos, streams = 8, []
    while pos < len(data):
        n = struct.unpack('>I', data[pos:pos+4])[0]
        kind, payload = data[pos+4:pos+8], data[pos+8:pos+8+n]
        assert zlib.crc32(kind + payload) & 0xffffffff == struct.unpack('>I', data[pos+8+n:pos+12+n])[0]
        if kind == b'IHDR':
            w,h,depth,color,comp,filt,interlace=struct.unpack('>IIBBBBB',payload)
            assert (depth,color,comp,filt,interlace)==(8,2,0,0,0)
        elif kind == b'IDAT': streams.append(payload)
        pos += n+12
    compressed=b''.join(streams)
    assert len(zlib.decompress(compressed)) == h*(w*3+1)
    return w,h,compressed

def pdf(entries, destination, title):
    objects=[None]
    def reserve(): objects.append(None); return len(objects)-1
    def add(value):
        i=reserve();objects[i]=value.encode('ascii') if isinstance(value,str) else value;return i
    def stream(header, content): return add(f'<< {header} /Length {len(content)} >>\nstream\n'.encode()+content+b'\nendstream')
    def text(x,y,size,value):
        escaped=value.encode('cp1252',errors='replace').replace(b'\\',b'\\\\').replace(b'(',b'\\(').replace(b')',b'\\)')
        return f'BT /F1 {size} Tf {x} {y} Td ('.encode()+escaped+b') Tj ET\n'
    catalog, pages, outlines, cover = reserve(), reserve(), reserve(), reserve()
    font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
    page_ids=[reserve() for _ in entries]; marks=[reserve() for _ in entries]
    for i, e in enumerate(entries):
        w,h,compressed=png_stream(ROOT/e['file'])
        im=stream(f'/Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns {w} >>',compressed)
        pw,ph=w/2,h/2+26
        content=f'q {pw} 0 0 {h/2} 0 26 cm /Im Do Q\n'.encode()+text(8,9,8,e['label']+' | Maquette statique · données fictives')
        content_id=stream('',content)
        objects[page_ids[i]]=f'<< /Type /Page /Parent {pages} 0 R /MediaBox [0 0 {pw} {ph}] /Resources << /XObject << /Im {im} 0 R >> /Font << /F1 {font} 0 R >> >> /Contents {content_id} 0 R >>'.encode()
        label=('\ufeff'+e['label']).encode('utf-16be').hex()
        prev=f'/Prev {marks[i-1]} 0 R ' if i else ''
        nxt=f'/Next {marks[i+1]} 0 R ' if i+1<len(entries) else ''
        objects[marks[i]]=f'<< /Title <{label}> /Parent {outlines} 0 R {prev}{nxt}/Dest [{page_ids[i]} 0 R /Fit] >>'.encode()
    # A compact, clickable chapter TOC. Every individual image also has a bookmark.
    chapters=OrderedDict()
    for i,e in enumerate(entries): chapters.setdefault(e['group'],i)
    cover_content=b'0.07 0.24 0.27 rg\n'
    cover_content+=text(30,806,23,'Nora — Station claire')+text(30,778,15,title)
    cover_content+=text(30,752,11,f'{len(entries)} pages d’images · voix principale, écrit en secours')
    cover_content+=text(30,732,10,'Sommaire cliquable ; un signet par écran. Aucune application publiée.')
    annotations=[]
    for n,(chapter,index) in enumerate(chapters.items()):
        y=698-n*28
        cover_content+=text(36,y,11,chapter)
        cover_content+=text(522,y,10,str(index+2))
        annotations.append(add(f'<< /Type /Annot /Subtype /Link /Rect [28 {y-5} 568 {y+16}] /Border [0 0 0] /Dest [{page_ids[index]} 0 R /Fit] >>'))
    cover_content+=text(30,48,10,'Téléphone : cadre 360 × 780 CSS px, images 720 × 1560 px.')
    cover_content+=text(30,31,9,'Les fonctions illustrées restent à intégrer et qualifier. Écrans longs : vues « suite ».')
    cover_stream=stream('',cover_content)
    objects[cover]=f'<< /Type /Page /Parent {pages} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 {font} 0 R >> >> /Contents {cover_stream} 0 R /Annots [{" ".join(f"{x} 0 R" for x in annotations)}] >>'.encode()
    objects[pages]=f'<< /Type /Pages /Count {len(entries)+1} /Kids [{" ".join(f"{x} 0 R" for x in [cover]+page_ids)}] >>'.encode()
    objects[outlines]=f'<< /Type /Outlines /First {marks[0]} 0 R /Last {marks[-1]} 0 R /Count {len(entries)} >>'.encode()
    objects[catalog]=f'<< /Type /Catalog /Pages {pages} 0 R /Outlines {outlines} 0 R /PageMode /UseOutlines /OpenAction [{cover} 0 R /Fit] >>'.encode()
    assert all(x is not None for x in objects[1:])
    data=bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); offsets=[0]
    for i,obj in enumerate(objects[1:],1):
        offsets.append(len(data));data+=f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n'
    xref=len(data);data+=f'xref\n0 {len(objects)}\n0000000000 65535 f \n'.encode()
    for offset in offsets[1:]:data+=f'{offset:010d} 00000 n \n'.encode()
    data+=f'trailer\n<< /Size {len(objects)} /Root {catalog} 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode()
    destination.parent.mkdir(exist_ok=True)
    destination.write_bytes(data)
    return len(entries)+1

entries=[]
for s in screens:
    entries.append({'file':s['image'],'label':s['id']+' · '+s['title'],'group':s['domain']})
    if s['continuation']:entries.append({'file':s['continuation'],'label':s['id']+' · suite après défilement','group':s['domain']})
for key,folder,group in [('components','composants','Bibliothèque de composants'),('flows','parcours','Parcours et enchaînements')]:
    for b in inventory[key]:entries.append({'file':folder+'/'+b['id']+'.png','label':b['id']+' · '+b['title'],'group':group})
pages=pdf(entries,ROOT/'Nora-interfaces-detaillees.pdf','Toutes les interfaces')
pdf([e for e in entries if e['group']=='Parcours et enchaînements'],ROOT/'Nora-parcours.pdf','Parcours et enchaînements')
chapters=[]
for i,(domain,items) in enumerate(groups.items(),1):
    filename=f'chapitres/{i:02d}.pdf'
    pdf([e for e in entries if e['group']==domain],ROOT/filename,domain)
    chapters.append((domain,filename,items))
pdf([e for e in entries if e['group']=='Bibliothèque de composants'],ROOT/'Nora-composants.pdf','Bibliothèque de composants')

# Navigation intentions, shared by voice and manual inputs. This is a static specification.
links={
1:[2],2:[3,88],3:[98,21,6,4,5,7,37],4:[9,24,69],5:[17,41,42,82],6:[13,19,31,43,49,67,73,55,61,79,85],
7:[98,8,9,91],8:[9,98],9:[10,11,34,67,12,98],10:[9,98],11:[21,98],12:[7,48,57],
13:[16,15,14,17,98],14:[16,98],15:[16,98],16:[39,34,69,98],17:[18,69,98],18:[22,21],
19:[20,21,24,98],20:[21,98],21:[23,98,68,22],22:[35,39,21],23:[22,98,68],24:[21,78,86],
25:[26,29,21,30],26:[27,28,21,93],27:[26,28,21],28:[26,21],29:[26,60,81],30:[21,23,29],
31:[32,33,98],32:[34,33,48,57],33:[32,98],34:[35,39,98],35:[36,37,98],36:[34,41,98],
37:[39,38,42,98],38:[37,98],39:[40,41,96,98],40:[69,66,98],41:[69,72,98],42:[39,96,57,98],
43:[44,45,46,98],44:[46,47,48,98],45:[44,98],46:[44,47,98],47:[44,46,98],48:[44,98],
49:[53,52,50,51,98],50:[99,98],51:[52,98],52:[54,53,37,98],53:[39,69,49],54:[52,98],
55:[56,57,60,98],56:[65,87,98],57:[58,59,87,98],58:[57,98],59:[42,55,98],60:[63,65,98],
61:[62,63,64,65,98],62:[63,65,98],63:[65,61],64:[61,98],65:[66,61,88],66:[40,64,98],
67:[68,69,98],68:[67,71,98],69:[70,71,72,98],70:[69,98],71:[67,98],72:[18,69,98],
73:[74,75,76,98],74:[24,75,77,98],75:[74,98],76:[75,74,98],77:[73],78:[24,21,98],
79:[80,81,82,83,84,100,98],80:[3,98],81:[29,98],82:[5,98],83:[1,98],84:[18,64,98],
85:[86,87,88,89,90,98],86:[24,87,25,98],87:[85,98],88:[85,98],89:[90,85,98],90:[89,85,98],
91:[98,8,68],92:[9,3],93:[23,26],94:[39,96],95:[40,39,98],96:[39,37],
97:[98,21,100,7,37],98:[99,27,28,21,30,93],99:[49,53,100,98],100:[29,55,58,61,98],
101:[102,103,104],102:[101,104],103:[104,101],104:[103],105:[106,107,108],106:[105,107,108],107:[105,108],108:[105,106]}
transitions=[]
for number, targets in links.items():
    sid=f'S{number:03d}'
    transitions.append({'from':sid,'title':by_id[sid]['title'],'destinations':[{'to':f'S{target:03d}','title':by_id[f'S{target:03d}']['title']} for target in targets]})
extra_links={109:[110,111,112,113],110:[109,114],111:[109,113],112:[21,109],113:[114,116,109],114:[113],115:[68,21,117],116:[121,48,64,113],117:[21,78],118:[59,42,123],119:[21,39],120:[21,95],121:[55,57,116],122:[21,98,115,109],123:[118,117,119],124:[29,25,60],125:[1,126],126:[1,125],127:[122,109,115,117,116],128:[24,113,117,118,89]}
for number,targets in extra_links.items():
 sid=f'S{number:03d}'
 transitions.append({'from':sid,'title':by_id[sid]['title'],'destinations':[{'to':f'S{target:03d}','title':by_id[f'S{target:03d}']['title']} for target in targets]})
for transition in transitions:
 if transition['from']=='S021':
  for target in [109,115,116,117,118,119,120,128]:
   sid=f'S{target:03d}'
   transition['destinations'].append({'to':sid,'title':by_id[sid]['title']})
 if transition['from']=='S006':transition['destinations'].append({'to':'S109','title':'Prompts'})
assert len(transitions)==len(screens)
(ROOT/'transitions.json').write_text(json.dumps({'status':'Design statique, navigation à implémenter','global':'Retour = écran précédent ; QG = S003 ; Projets = S007 ; Activité = S037. Une demande voix ou texte conserve le même contexte. Les cibles responsive sont des équivalences, pas des changements de taille déclenchés par un bouton.','screens':transitions},ensure_ascii=False,indent=2))
md=['# Nora — Station claire, toutes les interfaces en images','',f'{len(screens)} écrans : {sum(s["format"]=="mobile" for s in screens)} mobiles, 4 tablette, 4 ordinateur. {sum(bool(s["continuation"]) for s in screens)} vues supplémentaires après défilement, 6 planches de composants et 6 parcours.','',
'Direction Station claire : science-fiction lumineuse, porcelaine, bleu glacier, touches lilas et orange. Logo Nora à orbite et drone communs sur tous les écrans. Voix principale ; écriture et formulaires accessibles en secours. Tous les exemples de données, horaires, capacités et coûts sont fictifs.','',
'Ces images sont rendues à partir de composants HTML/CSS communs pour garder des proportions et libellés cohérents. Les commandes et services illustrés restent à implémenter : ce dossier ne constitue pas une application ni une qualification des fonctions Codex.','',
'## Ouvrir le dossier','',
'- [Aperçu accueil, conversation et menu](apercu.png).',
'- [Conventions communes](../../docs/CONVENTIONS-UI.md).',
'- [Les parcours en PDF](Nora-parcours.pdf) : commencer ici pour comprendre les enchaînements.',
'- [Toutes les interfaces en PDF](Nora-interfaces-detaillees.pdf) : sommaire cliquable, signet par écran, proportions conservées.',
'- [Les composants en PDF](Nora-composants.pdf).',
'- [Archive de toutes les images](Nora-images.zip).','',
'Téléphone : 360 × 780 CSS px, rendu 720 × 1560 px. Tablette : paysage 1024 × 768 ou portrait 768 × 1024 ; web : 1440 × 900. Les cadres ne contiennent pas de coque décorative. Les commandes du bas restent en place lors du défilement.','',
'## Parcours illustrés','']
for b in inventory['flows']:md.append(f'- [{b["id"]} · {b["title"]}](parcours/{b["id"]}.png)')
md+=['','## Composants','']
for b in inventory['components']:md.append(f'- [{b["id"]} · {b["title"]}](composants/{b["id"]}.png)')
md+=['','## Tous les écrans','']
for domain,filename,items in chapters:
    md += [f'### {domain}','',f'[Ouvrir ce chapitre en PDF]({filename})','']
    for s in items:
        suite=f' · [suite après défilement]({s["continuation"]})' if s['continuation'] else ''
        md.append(f'- [{s["id"]} · {s["title"]}]({s["image"]}){suite}')
    md.append('')
md+=['## Navigation et limites','',
'Chaque écran reprend le logo Nora et les composants communs. Les bulles présentent auteur/date/actions dans l’en-tête et fournisseur/modèle/durée/tokens sur une ligne dans le footer. Prompts reste le même libellé partout. Les compteurs restent compacts et leurs détails ont des vues dédiées.',
'Contrôles supplémentaires des 120 écrans mobiles : 320 × 568 et 360 × 648. Les contenus longs restent défilables, les commandes principales accessibles. Ces vérifications graphiques ne qualifient ni clavier réel ni services.', '',
'[Table des passages entre écrans](PARCOURS.md). Les parcours principaux montrent les embranchements écrits et les cas de reprise. Retour conserve le contexte ; la navigation basse mène au QG, aux projets et à l’activité.','',
'Les menus, changements de switch, ouvertures de formulaire et validations sont des intentions de design. L’authentification, les fournisseurs de voix, les droits, la concurrence et la parité Codex devront être qualifiés avec le moteur réel. La chaîne vocale indépendante a fait l’objet d’un essai séparé ; ce dossier ne valide pas le micro mobile ni le duplex.','',
'La série QG studio précédente reste historique. Cette livraison comprend S001–S128. Les maquettes sont statiques, les exemples sont fictifs ; les fonctions ne sont pas présumées intégrées.']
(ROOT/'README.md').write_text('\n'.join(md)+'\n')
route_md=['# Enchaînements des interfaces','',
'La voix et le texte expriment les mêmes intentions avec les mêmes droits. Une demande réversible complète est exécutée puis résumée ; demander seulement les informations manquantes. Les actions à effets matériels nouveaux passent par une décision préparée.','',
'Les six planches de parcours donnent des exemples, avec branches. Hors ligne, erreur temporaire et issue externe inconnue sont des cas alternatifs, pas trois étapes obligatoires.','',
'Les destinations ci-dessous précisent les passages prévus. Ce sont des maquettes statiques, sans boutons exécutables. Les vues S101–S108 montrent des adaptations au format, pas un parcours imposant de changer d’appareil.','',
'| Écran de départ | Destinations prévues |','|---|---|']
for t in transitions:
    start=f'[{t["from"]} · {t["title"]}](ecrans/{t["from"]}.png)'
    destinations=' · '.join(f'[{d["to"]} {d["title"]}](ecrans/{d["to"]}.png)' for d in t['destinations'])
    route_md.append(f'| {start} | {destinations} |')
(ROOT/'PARCOURS.md').write_text('\n'.join(route_md)+'\n')
(ROOT/'manifest-livraison.json').write_text(json.dumps({'screens':screens,'components':inventory['components'],'flows':inventory['flows'],'pdfPages':pages},ensure_ascii=False,indent=2))
image_files=[ROOT/e['file'] for e in entries]
additional_images=([ROOT/'apercu.png'] if (ROOT/'apercu.png').exists() else [])+sorted((ROOT/'petits-ecrans').glob('*.png'))
pdf_files=list((ROOT/'chapitres').glob('*.pdf'))+[ROOT/'Nora-interfaces-detaillees.pdf',ROOT/'Nora-parcours.pdf',ROOT/'Nora-composants.pdf']
with zipfile.ZipFile(ROOT/'Nora-images.zip','w',zipfile.ZIP_DEFLATED) as z:
    for p in image_files+additional_images+[ROOT/'README.md',ROOT/'PARCOURS.md',ROOT/'transitions.json',ROOT/'manifest-livraison.json']:
        z.write(p,p.relative_to(ROOT))
with zipfile.ZipFile(ROOT/'Nora-images.zip') as z:
    assert z.testzip() is None
    assert len([n for n in z.namelist() if n.endswith('.png')])==len(entries)+len(additional_images)
for p in image_files+pdf_files+[ROOT/'Nora-images.zip']:
    assert p.is_file() and p.stat().st_size>1000
    p.chmod(p.stat().st_mode|0o444)
summary={'screens':len(screens),'mobile':sum(s['format']=='mobile' for s in screens),'tablet':sum(s['format']=='tablet' for s in screens),'desktop':sum(s['format']=='desktop' for s in screens),'scrollContinuations':sum(bool(s['continuation']) for s in screens),'componentBoards':len(inventory['components']),'flowBoards':len(inventory['flows']),'pngCount':len(entries),'smallScreenCaptures':len(list((ROOT/'petits-ecrans').glob('*.png'))),'zipPngCount':len(entries)+len(additional_images),'pdfPages':pages,'zipVerified':True,'browserErrors':report['browserErrors'],'pdfBytes':(ROOT/'Nora-interfaces-detaillees.pdf').stat().st_size}
(ROOT/'verification-livraison.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps(summary,ensure_ascii=False))
