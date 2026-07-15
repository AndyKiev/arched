# Перша стадія (збірка)
FROM node:20-slim AS build

ARG APP_HTTP_PROXY
ARG APP_MODE

ENV HTTP_PROXY=$APP_HTTP_PROXY
ENV HTTPS_PROXY=$APP_HTTP_PROXY
ENV APP_MODE=$APP_MODE

RUN npm config set proxy $HTTP_PROXY && npm config set https-proxy $HTTPS_PROXY

WORKDIR /app

COPY ./frontend/package.json ./package.json
RUN npm install --no-warnings

COPY ./frontend ./
COPY ./frontend/.env.testing .env

#RUN npm run build
RUN npx vite build --mode $APP_MODE

# Друга стадія (сервер Nginx)
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
#COPY --from=build /app/nginx.conf /etc/nginx/conf.d/default.conf
COPY ./frontend/nginx.conf /etc/nginx/conf.d/default.conf


EXPOSE 4000

CMD [ "nginx", "-g", "daemon off;" ]


