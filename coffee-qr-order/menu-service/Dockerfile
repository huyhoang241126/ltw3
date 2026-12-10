FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY target/menu-service-1.0.0-SNAPSHOT.jar app.jar
# Cổng mặc định chỉ mang tính tài liệu; cổng chạy thực tế do biến SERVER_PORT quyết định
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "/app/app.jar"]

