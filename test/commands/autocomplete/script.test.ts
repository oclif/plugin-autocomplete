import {Config} from '@oclif/core'
import {runCommand} from '@oclif/test'
import {expect} from 'chai'

// autocomplete will throw error on windows ci
import skipWindows from '../../helpers/runtest.js'

skipWindows('autocomplete:script', () => {
  it('provides bash profile config', async () => {
    const config = await Config.load(import.meta.url)
    const {stdout} = await runCommand('autocomplete:script bash', config)
    expect(stdout).to.contain(`
OCLIF_EXAMPLE_AC_BASH_SETUP_PATH=${config.cacheDir}/autocomplete/bash_setup && test -f $OCLIF_EXAMPLE_AC_BASH_SETUP_PATH && source $OCLIF_EXAMPLE_AC_BASH_SETUP_PATH; # oclif-example autocomplete setup
`)
  })

  it('provides zsh profile config', async () => {
    const config = await Config.load(import.meta.url)
    const {stdout} = await runCommand('autocomplete:script zsh', config)
    expect(stdout).to.contain(`
OCLIF_EXAMPLE_AC_ZSH_SETUP_PATH=${config.cacheDir}/autocomplete/zsh_setup && test -f $OCLIF_EXAMPLE_AC_ZSH_SETUP_PATH && source $OCLIF_EXAMPLE_AC_ZSH_SETUP_PATH; # oclif-example autocomplete setup
`)
  })

  it('provides fish completion stub', async () => {
    const config = await Config.load(import.meta.url)
    const {stdout} = await runCommand('autocomplete:script fish', config)
    const file = `${config.cacheDir}/autocomplete/functions/fish/oclif-example.fish`
    expect(stdout).to.contain(`
test -f '${file}'; or begin; type -q oclif-example; and oclif-example autocomplete --refresh-cache >/dev/null 2>&1; end; test -f '${file}'; and source '${file}'; # oclif-example autocomplete setup
`)
  })
})
