// The checks that both pipelines run. Each one is a command of scripts/ci.sh.
def check(String name, String command) {
  stage(name) {
    sh "scripts/ci.sh ${command}"
  }
}

def run(String version, boolean buildImage) {
  try {
    check('Get dependencies', 'prepare')
    parallel(
      'Web': { check('Format, lint, types, unit tests', 'web') },
      'Files': { check('Scripts and Terraform', 'files') },
      'Secrets': { check('Secrets in the history', 'secrets') },
      'Vulnerabilities': { check('Known vulnerabilities', 'vulnerabilities') }
    )
    check('End-to-end', 'e2e')
    if (buildImage) {
      check('Build image', "image ${version}")
      check('Scan image', "scan ${version}")
    }
  } finally {
    junit testResults: 'reports/*.xml', allowEmptyResults: true
    archiveArtifacts artifacts: 'apps/web/playwright-report/**', allowEmptyArchive: true
  }
}

return this
