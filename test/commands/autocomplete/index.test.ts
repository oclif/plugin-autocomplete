import {Config} from '@oclif/core'
import {runCommand} from '@oclif/test'
import {expect} from 'chai'

// autocomplete will throw error on windows ci
import skipWindows from '../../helpers/runtest.js'

skipWindows('autocomplete index', () => {
  it('provides bash instructions', async () => {
    const {stdout} = await runCommand('autocomplete bash')
    expect(stdout).to.contain(`Setup Instructions for OCLIF-EXAMPLE CLI Autocomplete ---`)
  })

  it('provides zsh instructions', async () => {
    const {stdout} = await runCommand('autocomplete zsh')
    expect(stdout).to.contain(`Setup Instructions for OCLIF-EXAMPLE CLI Autocomplete ---`)
  })

  it('provides fish instructions', async () => {
    const {stdout} = await runCommand('autocomplete fish')
    expect(stdout).to.contain(`Setup Instructions for OCLIF-EXAMPLE CLI Autocomplete ---`)
    expect(stdout).to.contain(
      'mkdir -p $__fish_config_dir/completions; and oclif-example autocomplete:script fish > $__fish_config_dir/completions/oclif-example.fish; and source $__fish_config_dir/completions/oclif-example.fish',
    )
  })

  it('provides fish instructions that install a completion file for every bin alias', async () => {
    const config = await Config.load(import.meta.url)
    config.pjson.oclif.binAliases = ['oex', 'oex2']
    const {stdout} = await runCommand('autocomplete fish', config)
    expect(stdout).to.contain(
      'mkdir -p $__fish_config_dir/completions; and for name in oclif-example oex oex2; oclif-example autocomplete:script fish > $__fish_config_dir/completions/$name.fish; end; and source $__fish_config_dir/completions/oclif-example.fish',
    )
  })
})
