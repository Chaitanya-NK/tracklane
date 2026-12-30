# The part of Jenkins that you see. It runs no builds itself.
FROM jenkins/jenkins:2.580.3-lts-jdk21
COPY plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt
COPY jenkins.yaml jobs.groovy /usr/share/jenkins/config/
