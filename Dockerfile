FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY package*.json ./
RUN npm ci
COPY frontend frontend
COPY public public
RUN npm run build:production

FROM eclipse-temurin:25-jdk AS backend
WORKDIR /build
COPY src src
RUN javac --release 24 -encoding UTF-8 -sourcepath src -d classes src/BankServer.java
ADD --checksum=sha256:6c8e6692b521376d89bc5618c16cdeaf8c61854329f4fa25677ed08776c5bb76 https://repo.maven.apache.org/maven2/com/mysql/mysql-connector-j/9.3.0/mysql-connector-j-9.3.0.jar /build/mysql.jar
RUN chmod 644 mysql.jar

FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=backend /build/classes classes
COPY --from=backend /build/mysql.jar mysql.jar
COPY --from=frontend /build/public public
ENV BANK_HTTP_HOST=0.0.0.0 BANK_CREATE_DB=false
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java","-cp","classes:mysql.jar","BankServer"]
