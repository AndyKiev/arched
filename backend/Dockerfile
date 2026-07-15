FROM python:3.11.9-slim AS python_base

ARG APP_HTTP_PROXY

ENV HTTP_PROXY=$APP_HTTP_PROXY
ENV HTTPS_PROXY=$APP_HTTP_PROXY

RUN /bin/sh -c 'echo "Acquire::http::Proxy \"${HTTP_PROXY}\";" > /etc/apt/apt.conf.d/99proxy' && \
    /bin/sh -c 'echo "Acquire::https::Proxy \"${HTTPS_PROXY}\";" >> /etc/apt/apt.conf.d/99proxy'

RUN apt-get update && apt-get install -y \
    fonts-liberation \
    libglib2.0-0 \
    libpango-1.0-0 \
    libpangoft2-1.0-0 \
    libpangocairo-1.0-0 \
    libharfbuzz0b \
    libharfbuzz-subset0 \
    libcairo2 \
    libgdk-pixbuf-2.0-0 \
    shared-mime-info \
    && rm -rf /var/lib/apt/lists/*

ENV POETRY_VERSION=1.8.3

RUN pip install poetry==${POETRY_VERSION}

ENV PATH="/root/.local/bin:${PATH}"

WORKDIR /app

COPY ./pyproject.toml ./poetry.lock ./

RUN poetry install --no-root --only main

COPY ./backend ./backend

RUN chmod +x /app/backend/entrypoint.sh /app/backend/generate_keys.sh

ENTRYPOINT ["/app/backend/entrypoint.sh"]

EXPOSE 8007
