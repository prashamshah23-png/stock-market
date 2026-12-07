# StockPulse cloud image: standard-library Python only, no pip installs.
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py webpush.py extras.py assistant.py ./
COPY public ./public
COPY certs ./certs
# /data must be a persistent volume so accounts and alerts survive restarts
ENV HOST=0.0.0.0 PORT=8080 STOCKPULSE_DATA=/data PYTHONUNBUFFERED=1
RUN mkdir -p /data
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s CMD python -c "import urllib.request,os;urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"8080\")}/healthz',timeout=4)"
CMD ["python", "server.py"]
