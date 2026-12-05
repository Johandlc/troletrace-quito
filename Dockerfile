# TroleTrace en una sola imagen: el frontend (React) se compila y Spring Boot lo sirve junto con la API.
#   docker build -t troletrace .
#   docker run -p 8080:8080 -e TROLETRACE_PROFILE=prod -e DB_HOST=... -e DB_NAME=... -e DB_USER=... -e DB_PASSWORD=... \
#              -e TROLETRACE_ADMIN_PASSWORD=... troletrace

# 1) Frontend
FROM node:22-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json frontend/
RUN cd frontend && npm ci --no-audit --no-fund
COPY database/datos database/datos
COPY frontend frontend
RUN cd frontend && npm run build

# 2) Backend (con el frontend dentro de static/)
FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /app
COPY backend/pom.xml .
RUN mvn -q -B dependency:go-offline
COPY backend/src src
COPY --from=frontend /app/frontend/dist src/main/resources/static
RUN mvn -q -B -DskipTests package && cp target/*.jar app.jar

# 3) Imagen final, sólo con el JRE
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 1001 troletrace
COPY --from=backend /app/app.jar app.jar
USER troletrace
ENV TROLETRACE_PROFILE=prod JAVA_OPTS="-XX:MaxRAMPercentage=75"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
