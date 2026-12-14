import {type Command, Config} from '@oclif/core'
import {type Plugin as IPlugin} from '@oclif/core/interfaces'
import {expect} from 'chai'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

import FishComp, {quote, word} from '../../src/autocomplete/fish.js'
// autocomplete will throw error on windows ci
import skipWindows from '../helpers/runtest.js'

async function load(): Promise<Command.Class> {
  throw new Error('commands are not loaded when generating fish completion')
}

type ConfigInternals = {
  loadCommands(plugin: IPlugin): void
  loadTopics(plugin: IPlugin): void
}

const commandPluginA: Command.Loadable = {
  aliases: [],
  args: {},
  flags: {
    'api-version': {
      aliases: ['apiv'],
      char: 'a',
      charAliases: ['A'],
      multiple: false,
      name: 'api-version',
      type: 'option',
    },
    color: {
      allowNo: true,
      name: 'color',
      summary: "Use colors, it's nice.",
      type: 'boolean',
    },
    'ignore-errors': {
      allowNo: false,
      char: 'i',
      name: 'ignore-errors',
      summary: 'Ignore errors.',
      type: 'boolean',
    },
    internal: {
      allowNo: false,
      hidden: true,
      name: 'internal',
      type: 'boolean',
    },
    json: {
      allowNo: false,
      name: 'json',
      summary: 'Format output as json.',
      type: 'boolean',
    },
    metadata: {
      char: 'm',
      multiple: true,
      name: 'metadata',
      type: 'option',
    },
    target: {
      multiple: false,
      name: 'target',
      options: ['dev', 'prod', 'my env'],
      summary: 'Target environment',
      type: 'option',
    },
  },
  hidden: false,
  hiddenAliases: [],
  id: 'deploy',
  load,
  pluginAlias: '@My/plugina',
  pluginType: 'core',
  strict: false,
  summary: 'Deploy a project',
}

const commandPluginB: Command.Loadable = {
  aliases: [],
  args: {},
  flags: {
    branch: {
      char: 'b',
      multiple: false,
      name: 'branch',
      type: 'option',
    },
  },
  hidden: false,
  hiddenAliases: [],
  id: 'deploy:functions',
  load,
  pluginAlias: '@My/pluginb',
  pluginType: 'core',
  strict: false,
  summary: 'Deploy a function.',
}

const commandPluginC: Command.Loadable = {
  aliases: ['find', 'x:y:z'],
  args: {},
  flags: {
    query: {
      multiple: false,
      name: 'query',
      summary: 'Search in $HOME\\docs with <%= config.bin %>\nonly the first line is used',
      type: 'option',
    },
  },
  hidden: false,
  hiddenAliases: [],
  id: 'search',
  load,
  pluginAlias: '@My/pluginc',
  pluginType: 'core',
  strict: false,
  summary: 'Search for a command',
}

const commandPluginD: Command.Loadable = {
  aliases: [],
  args: {},
  flags: {},
  hidden: false,
  hiddenAliases: [],
  id: 'app:execute:code',
  load,
  pluginAlias: '@My/plugind',
  pluginType: 'core',
  strict: false,
  summary: 'execute code',
}

const hiddenCommand: Command.Loadable = {
  aliases: [],
  args: {},
  flags: {},
  hidden: true,
  hiddenAliases: [],
  id: 'secret',
  load,
  pluginAlias: '@My/plugina',
  pluginType: 'core',
  strict: false,
  summary: 'A hidden command',
}

const pluginA: IPlugin = {
  _base: '',
  alias: '@My/plugina',
  commandIDs: ['deploy'],
  commands: [commandPluginA, commandPluginB, commandPluginC, commandPluginD, hiddenCommand],
  commandsDir: '',
  findCommand: load,
  hasManifest: false,
  hooks: {},
  isRoot: false,
  async load(): Promise<void> {
    await Promise.resolve()
  },
  moduleType: 'commonjs',
  name: '@My/plugina',
  options: {
    root: '',
  },
  pjson: {name: '@My/plugina', oclif: {}, version: '0.0.0'},
  root: '',
  tag: 'tag',
  topics: [
    {
      description: 'foo commands',
      name: 'foo',
    },
  ],
  type: 'core',
  valid: true,
  version: '0.0.0',
}

const plugins: IPlugin[] = [pluginA]

const deployArgs = {
  env: {description: 'Environment', input: [], name: 'env', options: ['dev', 'prod']},
  file: {input: [], name: 'file'},
  mode: {input: [], name: 'mode', options: ['fast', 'safe']},
} as unknown as Command.Loadable['args']

const functionsArgs = {
  name: {input: [], name: 'name', options: ['alpha', 'beta']},
} as unknown as Command.Loadable['args']

function isFishInstalled(): boolean {
  try {
    execFileSync('fish', ['--version'], {stdio: 'ignore'})
    return true
  } catch {
    return false
  }
}

function completeEach(file: string, lines: string[]): string[][] {
  const script =
    'function test-cli; end; function tc; end; source $argv[1]; or exit 1; for line in $argv[2..-1]; complete -C"$line"; echo ---; end'
  const output = execFileSync('fish', ['--no-config', '-c', script, file, ...lines], {
    cwd: path.dirname(file),
    encoding: 'utf8',
  })
  return output
    .split('---\n')
    .slice(0, lines.length)
    .map((block) =>
      block
        .split('\n')
        .filter(Boolean)
        .map((candidate) => candidate.split('\t', 1)[0]),
    )
}

function completeWith(file: string, line: string): string[] {
  return completeEach(file, [line])[0]
}

skipWindows('fish comp', () => {
  describe('fish', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../package.json')
    const config = new Config({root})
    const originalSeparator = process.env.OCLIF_AUTOCOMPLETE_TOPIC_SEPARATOR

    before(async () => {
      await config.load()

      for (const plugin of plugins) config.plugins.set(plugin.name, plugin)
      config.plugins.delete('@oclif/plugin-autocomplete')
      config.pjson.oclif.plugins = ['@My/pluginb']
      config.pjson.dependencies = {'@My/pluginb': '0.0.0'}
      const internals = config as unknown as ConfigInternals
      for (const plugin of config.getPluginsList()) {
        internals.loadCommands(plugin)
        internals.loadTopics(plugin)
      }
    })

    beforeEach(() => {
      delete process.env.OCLIF_AUTOCOMPLETE_TOPIC_SEPARATOR
      config.bin = 'test-cli'
    })

    afterEach(() => {
      config.binAliases = undefined
      config.topicSeparator = ':'
      commandPluginA.args = {}
      commandPluginB.args = {}
    })

    after(() => {
      if (originalSeparator === undefined) delete process.env.OCLIF_AUTOCOMPLETE_TOPIC_SEPARATOR
      else process.env.OCLIF_AUTOCOMPLETE_TOPIC_SEPARATOR = originalSeparator
      if (fish.dir) rmSync(fish.dir, {force: true, recursive: true})
    })

    describe('quoting', () => {
      it('quotes a value as a fish single-quoted word', () => {
        expect(quote('plain')).to.equal("'plain'")
        expect(quote('')).to.equal("''")
        expect(quote("it's")).to.equal(String.raw`'it\'s'`)
        expect(quote(String.raw`back\slash`)).to.equal(String.raw`'back\\slash'`)
        expect(quote('$x c* (cmd) `tick` ~ {a,b}')).to.equal("'$x c* (cmd) `tick` ~ {a,b}'")
      })

      it('only quotes words that need it', () => {
        for (const safe of ['dev', 'deploy:functions', '--api-version', 'a=b', 'v1.2', 'user@host', '50%']) {
          expect(word(safe)).to.equal(safe)
        }

        for (const unsafe of ['', 'my env', '$x', 'c*', "it's", String.raw`a\b`, '~', '{a,b}', '(x)', 'a;b']) {
          expect(word(unsafe)).to.equal(quote(unsafe))
        }
      })
    })

    describe('fish completion', () => {
      it('generates a valid completion file with spaces as topic separator and a bin alias', () => {
        config.binAliases = ['tc']
        config.topicSeparator = ' '
        expect(new FishComp(config).generate()).to.equal(`# fish completion for test-cli
# generated by @oclif/plugin-autocomplete, do not edit

complete -c test-cli -e
complete -c tc -e

function __test_cli_cmd_id
    set -l line (commandline -pc | string collect)
    if set -q __test_cli_ac_cache; and test "$__test_cli_ac_cache[1]" = "$line"
        echo $__test_cli_ac_cache[2]
        return
    end

    set -l ids app app:execute deploy x x:y deploy:functions search find x:y:z app:execute:code
    set -l tokens (commandline -opc)
    set -e tokens[1]
    set -l id ''
    set -l words 0
    for token in $tokens
        string match -q -- '-*' $token; and break
        set -l next $token
        test -n "$id"; and set next "$id:$token"
        contains -- $next $ids; or break
        set id $next
        set words (math $words + 1)
    end

    set -l exact 0
    test $words -eq (count $tokens); and set exact 1

    set -g __test_cli_ac_cache "$line" "$id" "$words" "$exact"
    echo $id
end

function __test_cli_using_id
    set -l id (__test_cli_cmd_id)
    test "$id" = "$argv[1]"
end

function __test_cli_using_topic
    set -l id (__test_cli_cmd_id)
    test "$id" = "$argv[1]"; and test "$__test_cli_ac_cache[4]" = 1
end

complete -c tc -w test-cli

complete -c test-cli -n '__test_cli_using_topic' -f -a 'app' -d 'execute code'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'deploy' -d 'Deploy a project'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'x' -d 'x commands'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'search' -d 'Search for a command'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'find' -d 'Search for a command'
complete -c test-cli -n '__test_cli_using_topic app' -f -a 'execute' -d 'execute code'
complete -c test-cli -n '__test_cli_using_topic app:execute' -f -a 'code' -d 'execute code'
complete -c test-cli -n '__test_cli_using_topic deploy' -a 'functions' -d 'Deploy a function.'
complete -c test-cli -n '__test_cli_using_topic x' -f -a 'y' -d 'x y commands'
complete -c test-cli -n '__test_cli_using_topic x:y' -f -a 'z' -d 'Search for a command'

complete -c test-cli -n '__test_cli_using_id deploy' -l api-version -s a -r
complete -c test-cli -n '__test_cli_using_id deploy' -l color -d 'Use colors, it\\'s nice.'
complete -c test-cli -n '__test_cli_using_id deploy' -l no-color -d 'Use colors, it\\'s nice.'
complete -c test-cli -n '__test_cli_using_id deploy' -l ignore-errors -s i -d 'Ignore errors.'
complete -c test-cli -n '__test_cli_using_id deploy' -l json -d 'Format output as json.'
complete -c test-cli -n '__test_cli_using_id deploy' -l metadata -s m -r
complete -c test-cli -n '__test_cli_using_id deploy' -l target -r -f -a 'dev prod \\'my env\\'' -d 'Target environment'
complete -c test-cli -n '__test_cli_using_id deploy' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id deploy:functions' -l branch -s b -r
complete -c test-cli -n '__test_cli_using_id deploy:functions' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id search' -l query -r -d 'Search in $HOME\\\\docs with test-cli'
complete -c test-cli -n '__test_cli_using_id search' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id find' -l query -r -d 'Search in $HOME\\\\docs with test-cli'
complete -c test-cli -n '__test_cli_using_id find' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id x:y:z' -l query -r -d 'Search in $HOME\\\\docs with test-cli'
complete -c test-cli -n '__test_cli_using_id x:y:z' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id app:execute:code' -l help -d 'Show help for command'
`)
      })

      it('generates a valid completion file with colon as topic separator', () => {
        config.topicSeparator = ' '
        process.env.OCLIF_AUTOCOMPLETE_TOPIC_SEPARATOR = 'colon'
        expect(new FishComp(config).generate()).to.equal(`# fish completion for test-cli
# generated by @oclif/plugin-autocomplete, do not edit

complete -c test-cli -e

function __test_cli_cmd_id
    set -l line (commandline -pc | string collect)
    if set -q __test_cli_ac_cache; and test "$__test_cli_ac_cache[1]" = "$line"
        echo $__test_cli_ac_cache[2]
        return
    end

    set -l ids deploy deploy:functions search find x:y:z app:execute:code
    set -l tokens (commandline -opc)
    set -e tokens[1]
    set -l id ''
    set -l words 0
    if test (count $tokens) -gt 0; and contains -- $tokens[1] $ids
        set id $tokens[1]
        set words 1
    end

    set -l exact 0
    test $words -eq (count $tokens); and set exact 1

    set -g __test_cli_ac_cache "$line" "$id" "$words" "$exact"
    echo $id
end

function __test_cli_using_id
    set -l id (__test_cli_cmd_id)
    test "$id" = "$argv[1]"
end

function __test_cli_using_topic
    set -l id (__test_cli_cmd_id)
    test "$id" = "$argv[1]"; and test "$__test_cli_ac_cache[4]" = 1
end

complete -c test-cli -n '__test_cli_using_topic' -f -a 'deploy' -d 'Deploy a project'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'deploy:functions' -d 'Deploy a function.'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'search' -d 'Search for a command'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'find' -d 'Search for a command'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'x:y:z' -d 'Search for a command'
complete -c test-cli -n '__test_cli_using_topic' -f -a 'app:execute:code' -d 'execute code'

complete -c test-cli -n '__test_cli_using_id deploy' -l api-version -s a -r
complete -c test-cli -n '__test_cli_using_id deploy' -l color -d 'Use colors, it\\'s nice.'
complete -c test-cli -n '__test_cli_using_id deploy' -l no-color -d 'Use colors, it\\'s nice.'
complete -c test-cli -n '__test_cli_using_id deploy' -l ignore-errors -s i -d 'Ignore errors.'
complete -c test-cli -n '__test_cli_using_id deploy' -l json -d 'Format output as json.'
complete -c test-cli -n '__test_cli_using_id deploy' -l metadata -s m -r
complete -c test-cli -n '__test_cli_using_id deploy' -l target -r -f -a 'dev prod \\'my env\\'' -d 'Target environment'
complete -c test-cli -n '__test_cli_using_id deploy' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id deploy:functions' -l branch -s b -r
complete -c test-cli -n '__test_cli_using_id deploy:functions' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id search' -l query -r -d 'Search in $HOME\\\\docs with test-cli'
complete -c test-cli -n '__test_cli_using_id search' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id find' -l query -r -d 'Search in $HOME\\\\docs with test-cli'
complete -c test-cli -n '__test_cli_using_id find' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id x:y:z' -l query -r -d 'Search in $HOME\\\\docs with test-cli'
complete -c test-cli -n '__test_cli_using_id x:y:z' -l help -d 'Show help for command'
complete -c test-cli -n '__test_cli_using_id app:execute:code' -l help -d 'Show help for command'
`)
      })

      it('uses the topic separator it is given instead of reading the environment', () => {
        config.topicSeparator = ' '
        process.env.OCLIF_AUTOCOMPLETE_TOPIC_SEPARATOR = 'colon'
        expect(new FishComp(config, true).generate()).to.contain("__test_cli_using_topic app' -f -a 'execute'")
      })

      it('wraps every bin alias', () => {
        config.binAliases = ['tc', 'tc2']
        const output = new FishComp(config).generate()
        expect(output).to.contain('complete -c test-cli -e\ncomplete -c tc -e\ncomplete -c tc2 -e\n')
        expect(output).to.contain('complete -c tc -w test-cli\ncomplete -c tc2 -w test-cli\n')
      })

      it('leaves out hidden commands and hidden flags', () => {
        const output = new FishComp(config).generate()
        expect(output).not.to.contain('secret')
        expect(output).not.to.contain('internal')
      })

      it('completes command aliases and adds the topics they need', () => {
        config.topicSeparator = ' '
        const output = new FishComp(config).generate()
        expect(output).to.contain(
          "complete -c test-cli -n '__test_cli_using_topic' -f -a 'find' -d 'Search for a command'",
        )
        expect(output).to.contain("complete -c test-cli -n '__test_cli_using_topic' -f -a 'x' -d 'x commands'")
        expect(output).to.contain("complete -c test-cli -n '__test_cli_using_topic x' -f -a 'y' -d 'x y commands'")
        expect(output).to.contain(
          "complete -c test-cli -n '__test_cli_using_topic x:y' -f -a 'z' -d 'Search for a command'",
        )
        expect(output).to.contain("complete -c test-cli -n '__test_cli_using_id x:y:z' -l query -r")
      })

      it('renders and quotes summaries', () => {
        const output = new FishComp(config).generate()
        expect(output).to.contain(
          String.raw`complete -c test-cli -n '__test_cli_using_id search' -l query -r -d 'Search in $HOME\\docs with test-cli'` +
            '\n',
        )
      })

      it('completes the options of positional arguments', () => {
        config.topicSeparator = ' '
        commandPluginA.args = deployArgs
        const output = new FishComp(config).generate()
        expect(output).to.contain('function __test_cli_using_arg\n')
        expect(output).to.contain(
          "complete -c test-cli -n '__test_cli_using_arg deploy 0 --api-version,-a,--apiv,-A,--target --metadata,-m' -f -a 'dev prod' -d 'Environment'\n",
        )
        expect(output).to.contain(
          "complete -c test-cli -n '__test_cli_using_arg deploy 2 --api-version,-a,--apiv,-A,--target --metadata,-m' -f -a 'fast safe'\n",
        )
      })

      it('omits the argument helper when no argument has options', () => {
        expect(new FishComp(config).generate()).not.to.contain('_using_arg')
      })
    })

    const fish = {dir: ''}

    function generate(name: string): string {
      const file = path.join(fish.dir, `${name}.fish`)
      writeFileSync(file, new FishComp(config).generate())
      return file
    }

    function skipWithoutFish(this: Mocha.Context): void {
      if (!isFishInstalled()) this.skip()
      fish.dir ||= mkdtempSync(path.join(tmpdir(), 'oclif-fish-'))
    }

    describe('generated file in fish', () => {
      before(skipWithoutFish)

      it('can be parsed by fish', () => {
        commandPluginA.args = deployArgs
        commandPluginB.args = functionsArgs
        config.binAliases = ['tc']
        for (const separator of [' ', ':'] as const) {
          config.topicSeparator = separator
          execFileSync('fish', ['--no-execute', generate(`syntax-${separator === ' ' ? 'spaces' : 'colon'}`)])
        }
      })
    })

    describe('completion in fish with spaces as topic separator', () => {
      const generated = {file: ''}

      before(skipWithoutFish)

      beforeEach(() => {
        config.topicSeparator = ' '
        config.binAliases = ['tc']
        commandPluginA.args = deployArgs
        commandPluginB.args = functionsArgs
        generated.file = generate('spaces')
      })

      const cases: Array<{absent?: string[]; line: string; present?: string[]; title: string}> = [
        {absent: ['secret'], line: 'test-cli ', present: ['app', 'deploy', 'find', 'search', 'x'], title: 'root'},
        {line: 'test-cli app ', present: ['execute'], title: 'a topic'},
        {absent: ['execute'], line: 'test-cli app foo ', title: 'no subtopic after an argument'},
        {absent: ['app', 'deploy'], line: 'test-cli --json ', title: 'no command after a flag'},
        {line: 'test-cli deploy ', present: ['functions', 'dev', 'prod'], title: 'a command that is also a topic'},
        {absent: ['functions', 'dev'], line: 'test-cli deploy x ', title: 'no subcommand after an argument'},
        {line: 'test-cli deploy dev x ', present: ['fast', 'safe'], title: 'the third argument'},
        {line: 'test-cli deploy --target ', present: ['dev', 'prod', 'my env'], title: 'flag options'},
        {
          absent: ['dev', 'fast'],
          line: 'test-cli deploy --api-version ',
          title: 'no argument options for a flag value',
        },
        {absent: ['dev', 'prod'], line: 'test-cli deploy --metadata a b ', title: 'values of a greedy multiple flag'},
        {
          absent: ['dev'],
          line: 'test-cli deploy --metadata a --json dev ',
          title: 'a boolean flag does not end a greedy flag',
        },
        {
          line: 'test-cli deploy --metadata a --api-version v dev x ',
          present: ['fast'],
          title: 'an option flag ends a greedy flag',
        },
        {absent: ['dev'], line: 'test-cli deploy --metadata=a b ', title: 'a greedy flag with its value attached'},
        {absent: ['dev'], line: 'test-cli deploy -ma b ', title: 'a greedy short flag with its value attached'},
        {absent: ['dev'], line: 'test-cli deploy --metadata a - ', title: 'a dash is a value of a greedy flag'},
        {line: 'test-cli deploy --metadata a -- b x ', present: ['fast'], title: '-- ends a greedy flag'},
        {line: 'test-cli deploy --apiv v ', present: ['dev'], title: 'flag aliases take a value'},
        {line: 'test-cli deploy -A v ', present: ['dev'], title: 'flag char aliases take a value'},
        {line: 'test-cli deploy -ia v ', present: ['dev'], title: 'grouped short flags'},
        {line: 'test-cli deploy -iaa ', present: ['dev'], title: 'a value attached to grouped short flags'},
        {line: 'test-cli deploy -iaa x y ', present: ['fast'], title: 'arguments after grouped short flags'},
        {line: 'test-cli deploy -iam a b ', present: ['fast'], title: 'a flag char inside an attached value'},
        {absent: ['dev'], line: 'test-cli deploy -im a ', title: 'a greedy flag at the end of grouped short flags'},
        {line: 'test-cli deploy - x ', present: ['fast'], title: 'a dash is an argument'},
        {line: 'test-cli deploy -5 x ', present: ['fast'], title: 'a negative number is an argument'},
        {line: 'test-cli deploy *.fish x ', present: ['fast'], title: 'a glob is one argument'},
        {line: 'test-cli deploy -av dev x ', present: ['fast'], title: 'a short flag with its value attached'},
        {
          line: 'test-cli deploy --api-version=v dev x ',
          present: ['fast'],
          title: 'a long flag with its value attached',
        },
        {absent: ['dev', 'fast'], line: 'test-cli deploy -- -x ', title: 'arguments after --'},
        {line: 'test-cli deploy -- -x y ', present: ['fast'], title: 'dash arguments after -- are counted'},
        {line: 'test-cli deploy functions ', present: ['alpha', 'beta'], title: 'a subcommand argument'},
        {line: 'test-cli deploy:functions ', present: ['alpha', 'beta'], title: 'a colon separated id'},
        {
          absent: ['alpha'],
          line: 'test-cli deploy:functions alpha ',
          title: 'the next argument of a colon separated id',
        },
        {line: 'test-cli deploy functions --', present: ['--branch', '--help'], title: 'subcommand flags'},
        {line: 'tc deploy ', present: ['functions'], title: 'a bin alias'},
        {line: 'test-cli x y ', present: ['z'], title: 'a command alias'},
      ]

      it('completes different command lines in the same fish session', () => {
        const [deploy, app, again] = completeEach(generated.file, [
          'test-cli deploy ',
          'test-cli app ',
          'test-cli deploy ',
        ])
        expect(deploy).to.include.members(['functions', 'dev'])
        expect(app).to.include('execute')
        expect(app).not.to.include.members(['functions', 'dev'])
        expect(again).to.deep.equal(deploy)
      })

      for (const {absent = [], line, present = [], title} of cases) {
        it(`"${line}" → ${title}`, () => {
          const candidates = completeWith(generated.file, line)
          expect(candidates).to.include.members(present)
          for (const candidate of absent) expect(candidates).not.to.include(candidate)
        })
      }
    })

    describe('completion in fish with colon as topic separator', () => {
      const generated = {file: ''}

      before(skipWithoutFish)

      beforeEach(() => {
        config.topicSeparator = ':'
        commandPluginA.args = deployArgs
        generated.file = generate('colon')
      })

      it('completes commands at the root', () => {
        expect(completeWith(generated.file, 'test-cli ')).to.include.members(['deploy', 'deploy:functions', 'search'])
      })

      it('completes arguments', () => {
        expect(completeWith(generated.file, 'test-cli deploy -- -x y ')).to.include.members(['fast'])
        expect(completeWith(generated.file, 'test-cli deploy ')).to.include.members(['dev', 'prod'])
        expect(completeWith(generated.file, 'test-cli deploy dev ')).not.to.include('deploy:functions')
      })
    })
  })
})
