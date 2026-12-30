// Production: checks main, builds a version, waits for a person, and puts it on the
// server. If the new version does not work, the old one comes back. All stages use the
// same commit, even if somebody merges in the meantime.
def version = ''
def commit = ''
def release = true

pipeline {
  agent none

  options {
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '50', artifactNumToKeepStr: '20'))
    timestamps()
  }

  environment {
    SITE = 'tracklane.chaitanya-nk.com'
  }

  stages {
    stage('Choose the version') {
      agent { label 'build' }
      steps {
        sh 'git clean -fdx --exclude=node_modules'
        withCredentials([gitUsernamePassword(credentialsId: 'github')]) {
          sh 'git fetch --quiet --tags --force origin'
        }
        script {
          version = params.EXISTING.trim()
          release = version == ''
          if (release) {
            version = sh(script: "scripts/ci.sh next ${params.BUMP}", returnStdout: true).trim()
          } else if (!(version ==~ /v\d+\.\d+\.\d+/)) {
            error 'A version looks like v0.1.0.'
          } else {
            sh "git rev-parse --verify --quiet refs/tags/${version}"
          }
          currentBuild.displayName = "${version} (#${env.BUILD_NUMBER})"
          commit = sh(script: release ? 'git rev-parse HEAD' : "git rev-parse 'refs/tags/${version}^{commit}'", returnStdout: true).trim()
          // Better now than after half an hour.
          sh 'test -s deploy/server/known_hosts || { echo "There is no server yet. See docs/server.md."; exit 1; }'
        }
      }
    }

    stage('Check and build') {
      when {
        beforeAgent true
        expression { release }
      }
      agent { label 'build' }
      options { timeout(time: 60, unit: 'MINUTES') }
      steps {
        sh "git checkout --quiet --force ${commit}"
        script {
          load('deploy/jenkins/checks.groovy').run(version, true)
        }
        archiveArtifacts artifacts: 'reports/*.sbom.json', fingerprint: true, allowEmptyArchive: true
      }
    }

    // No agent waits here, so CI goes on.
    stage('Approve') {
      options { timeout(time: 1, unit: 'DAYS') }
      steps {
        script {
          input message: "Put ${version} on ${env.SITE}?", ok: 'Deploy'
        }
      }
    }

    stage('Publish') {
      when {
        beforeAgent true
        expression { release }
      }
      agent { label 'build' }
      steps {
        sh "git checkout --quiet --force ${commit}"
        withCredentials([usernamePassword(credentialsId: 'github', usernameVariable: 'REGISTRY_USER', passwordVariable: 'REGISTRY_TOKEN')]) {
          withEnv(["RELEASE=${version}"]) {
            sh '''
              export DOCKER_CONFIG="$(mktemp -d)"
              trap 'rm -rf "$DOCKER_CONFIG"' EXIT
              echo "$REGISTRY_TOKEN" | docker login ghcr.io --username "$REGISTRY_USER" --password-stdin
              scripts/ci.sh push "$RELEASE"
            '''
          }
        }
        withCredentials([gitUsernamePassword(credentialsId: 'github')]) {
          sh "git tag --force ${version} ${commit} && git push origin ${version}"
        }
      }
    }

    stage('Deploy') {
      agent { label 'build' }
      options { timeout(time: 20, unit: 'MINUTES') }
      steps {
        sh "git checkout --quiet --force ${commit}"
        withCredentials([sshUserPrivateKey(credentialsId: 'server', keyFileVariable: 'SERVER_KEY')]) {
          withEnv(["RELEASE=${version}", "SERVER=ubuntu@${env.SITE}"]) {
            sh '''
              if scripts/server.sh deploy "$RELEASE" && scripts/smoke.sh "$SITE" "$RELEASE"; then
                exit 0
              fi
              echo "$RELEASE does not work, so the version before comes back."
              scripts/server.sh back "$RELEASE"
              exit 1
            '''
          }
        }
      }
    }
  }
}
