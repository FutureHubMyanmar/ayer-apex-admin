FROM ubuntu:24.04

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends asterisk python3 \
    && rm -rf /var/lib/apt/lists/*

COPY start-pilot.py /usr/local/bin/start-pilot.py
ENTRYPOINT ["python3", "/usr/local/bin/start-pilot.py"]
