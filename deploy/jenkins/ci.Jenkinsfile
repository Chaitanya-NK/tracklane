// CI: every check, for every commit on every branch. GitHub shows the result. The image
// is built (not pushed) on main only, because it takes a while.
pipeline {
  agent { label 'build' }

  options {
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
    timeout(time: 60, unit: 'MINUTES')
    timestamps()
  }

  stages {
    stage('Checks') {
      steps {
        sh 'git clean -fdx --exclude=node_modules'
        script {
          load('deploy/jenkins/checks.groovy').run('v0.0.0-ci', env.BRANCH_NAME == 'main')
        }
      }
    }
  }
}
