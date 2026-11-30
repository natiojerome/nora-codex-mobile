#!/usr/bin/env bash
# Optional CPU-only voice assets. No LLM provider credentials or user data.
set -euo pipefail
[[ $(id -u) == 0 ]] || { echo 'Root required'; exit 1; }
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends ca-certificates curl cmake build-essential ffmpeg
voice_build=$(mktemp -d /tmp/nora-voice-build.XXXXXXXX)
trap 'rm -rf -- "$voice_build"' EXIT
voice_commit=79b11911d9d38c4be2fc7dc8b4efeff3324c090f
curl --fail --location --proto '=https' --tlsv1.2 "https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/$voice_commit" --output "$voice_build/source.tar.gz"
tar -xzf "$voice_build/source.tar.gz" --directory "$voice_build"
voice_source="$voice_build/whisper.cpp-$voice_commit"
cmake -S "$voice_source" -B "$voice_build/build" -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build "$voice_build/build" --target whisper-cli --parallel 1
curl --fail --location --proto '=https' --tlsv1.2 https://huggingface.co/ggerganov/whisper.cpp/resolve/0b364b566045a405be7225ee1e415a073e04da77/ggml-small-q5_1.bin --output "$voice_build/ggml-small-q5_1.bin"
printf '%s  %s\n' ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb "$voice_build/ggml-small-q5_1.bin" | sha256sum --check --status
install -d -m 755 /opt/nora/voice/bin /opt/nora/voice/models /opt/nora/voice/licenses
install -m 755 "$voice_build/build/bin/whisper-cli" /opt/nora/voice/bin/whisper-cli
find "$voice_build/build" -type f -name '*.so*' -exec install -m 644 '{}' /opt/nora/voice/bin/ ';'
install -m 644 "$voice_build/ggml-small-q5_1.bin" /opt/nora/voice/models/ggml-small-q5_1.bin
install -m 644 "$voice_source/LICENSE" /opt/nora/voice/licenses/whisper-MIT.txt
LD_LIBRARY_PATH=/opt/nora/voice/bin /opt/nora/voice/bin/whisper-cli --help >/dev/null 2>&1
echo 'Local Whisper assets installed. Deploy the gateway, then run deploy/ubuntu/deploy-voice.py.'
