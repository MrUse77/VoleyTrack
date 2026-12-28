# ---- Stage 1: build (JDK 21 + Gradle wrapper) ----
FROM eclipse-temurin:21-jdk AS build

WORKDIR /workspace

# Capa de dependencias: wrapper + descriptores de build primero para que
# Docker cache el download de dependencias mientras no cambien.
COPY gradlew ./
COPY gradle/ gradle/
COPY settings.gradle build.gradle ./
RUN chmod +x gradlew \
    && ./gradlew dependencies --no-daemon --console=plain > /dev/null 2>&1 || true

# Código fuente (via .dockerignore excluimos build/, .gradle/, .git, IDE, etc.)
COPY src/ src/

RUN ./gradlew bootJar --no-daemon --console=plain

# Jar ejecutable (no -plain) a una ruta estable para el runtime.
RUN cp build/libs/*-SNAPSHOT.jar app.jar \
    && rm -f build/libs/*-plain.jar \
    && ls -l /workspace/app.jar

# ---- Stage 2: runtime (JRE 21 Alpine, non-root) ----
FROM eclipse-temurin:21-jre-alpine AS runtime

RUN addgroup -S voleytrack \
    && adduser -S -G voleytrack voleytrack

WORKDIR /app

COPY --from=build /workspace/app.jar /app/app.jar

# busybox wget ya viene en Alpine: suficiente para healthchecks de compose.
USER voleytrack

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
