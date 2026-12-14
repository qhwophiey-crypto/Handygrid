# Single-image HandyGrid service: Spring Boot API + main frontend at /
# + dashboard-ts under /dashboard, all from one Render web service.
# Build context is the repo root; .dockerignore excludes local artifacts
# and the gitignored Neon env file, and only the paths copied below enter
# the image.

# --- Frontend (main app, served at /) ---
FROM node:24-alpine AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm install
COPY frontend/ ./
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# --- Dashboard-ts (served at /dashboard) ---
FROM node:24-alpine AS dashboard-build
WORKDIR /build
COPY dashboard-ts/package.json dashboard-ts/package-lock.json ./
RUN npm install
COPY dashboard-ts/ ./
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# --- Backend jar with both SPAs as static resources ---
FROM eclipse-temurin:21-jdk-alpine AS backend-build
WORKDIR /app
COPY backend/gradlew backend/gradlew.bat ./
COPY backend/gradle gradle
COPY backend/build.gradle backend/settings.gradle ./
COPY backend/src src
# Windows checkouts may carry CRLF in gradlew, which breaks its shebang on Linux.
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew && ./gradlew bootJar --no-daemon -x test
# Overlay the SPA builds into the jar's static resources, then rebuild so
# they land in BOOT-INF/classes/static (main app at /, dashboard at /dashboard).
COPY --from=frontend-build /build/dist ./src/main/resources/static
COPY --from=dashboard-build /build/dist ./src/main/resources/static/dashboard
RUN ./gradlew bootJar --no-daemon -x test

# --- Runtime ---
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN apk add --no-cache curl
COPY --from=backend-build /app/build/libs/*.jar app.jar
EXPOSE 8080
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0"
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
