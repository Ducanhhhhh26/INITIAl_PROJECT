FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /workspace
COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
RUN chmod +x gradlew
COPY src ./src
RUN ./gradlew --no-daemon bootJar

FROM eclipse-temurin:21-jre-jammy
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -r supplyflow \
    && useradd -r -g supplyflow supplyflow
WORKDIR /app
COPY --from=build /workspace/build/libs/supplyflow.jar ./supplyflow.jar
USER supplyflow
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/supplyflow.jar"]
