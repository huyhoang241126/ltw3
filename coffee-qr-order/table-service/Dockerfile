FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY target/table-service-1.0.0-SNAPSHOT.jar app.jar
EXPOSE 8092
ENTRYPOINT ["java", "-jar", "/app/app.jar"]

