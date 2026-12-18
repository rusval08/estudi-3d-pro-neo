FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl python3 libgtk-3-0t64 libwebkit2gtk-4.1-0 \
    libglu1-mesa libgl1 libegl1 libopengl0 libosmesa6 libx11-6 libxkbcommon0 \
    libxss1 libxrandr2 libxi6 libxinerama1 libxcursor1 libsm6 libice6 \
    libnss3 libsecret-1-0 libmspack0t64 libgstreamer1.0-0 \
    libgstreamer-plugins-base1.0-0 libasound2t64 libdbus-1-3 libudev1 \
    libfuse2t64 libfontconfig1 fonts-dejavu-core xvfb xauth \
    && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /opt/creality && cd /opt/creality \
    && curl --fail --location --retry 3 'https://github.com/CrealityOfficial/CrealityPrint/releases/download/v7.3.0/CrealityPrint-V7.3.0.6157-x86_64-Release.AppImage' -o creality.AppImage \
    && echo '55dedb43928b792e311d3223bc8072402d84ed456cc05239e027a10297c89955  creality.AppImage' | sha256sum -c - \
    && chmod +x creality.AppImage && ./creality.AppImage --appimage-extract >/dev/null \
    && test -x squashfs-root/AppRun && rm creality.AppImage
WORKDIR /app
COPY . /app/
RUN python3 -m unittest -v
ENV HOME=/tmp/printlab-home XDG_CACHE_HOME=/tmp/printlab-home/cache XDG_CONFIG_HOME=/tmp/printlab-home/config LIBGL_ALWAYS_SOFTWARE=1 GDK_BACKEND=x11
RUN mkdir -p /tmp/printlab-home/cache /tmp/printlab-home/config
ENV PORT=10000 PYTHONUNBUFFERED=1
CMD ["python3","server.py"]
