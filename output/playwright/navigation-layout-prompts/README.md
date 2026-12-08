# Qualification de navigation et prompts — 8 décembre 2026

Baseline : assets de 17360f4, mesures réelles dans Chromium avec les fixtures de
routage. header-layout-before.json dans tests/e2e/fixtures est la référence stable.
Les cinq pages ont été mesurées à 320/390/768/1100/1280/1440/1920 px. La comparaison
mobile porte sur x/y/largeur/hauteur des en-têtes, pas sur une identité pixel des
contenus ou des données simulées. Les contrôles visibles restent dans leur barre.

Les captures avant/après montrent les en-têtes, les menus et la page des prompts.
Les fixtures sont synthétiques, sans appel modèle ni écriture de données réelles.
Les rapports distinguent les parcours UI des tests backend. La publication et les
mesures sur les assets HTTPS sont dans ../navigation-layout-prompts-live.
