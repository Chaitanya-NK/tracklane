// Checked and deployed by the shared Jenkins: github.com/Chaitanya-NK/jenkins-shared-library
// CI runs these checks for every commit; Production runs them on main, then publishes the
// image and deploys it (scripts/ci.sh push, scripts/server.sh, scripts/smoke.sh).
@Library('pipelines') _

standardPipeline(
  site: 'tracklane.chaitanya-nk.com',
  checks: [
    [name: 'Get dependencies', run: 'scripts/ci.sh prepare'],
    [parallel: [
      'Format, lint, types, unit tests': 'scripts/ci.sh web',
      'Scripts and Terraform': 'scripts/ci.sh files',
      'Secrets in the history': 'scripts/ci.sh secrets',
      'Known vulnerabilities': 'scripts/ci.sh vulnerabilities',
    ]],
    [name: 'End-to-end', run: 'scripts/ci.sh e2e'],
    // CI builds the image on main only, because it takes a while.
    [name: 'Build image', run: 'scripts/ci.sh image "$VERSION"', images: true],
    [name: 'Scan image', run: 'scripts/ci.sh scan "$VERSION"', images: true],
  ],
  imagesOn: ['main'],
  archive: ['apps/web/playwright-report/**'],
)
