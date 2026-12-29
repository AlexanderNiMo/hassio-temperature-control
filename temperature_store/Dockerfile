FROM python:3.8.13-slim-buster
WORKDIR /app
COPY requerments.txt /app/requerments.txt
RUN pip3 install -r /app/requerments.txt
COPY src /app
CMD ["python3", "/app/main.py"]
