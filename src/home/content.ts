// Copy that must match the live setup contract character for character: https://workparty.dev/agents/setup.md
// ("## 1. Visa CLI" code block, and the first two lines of "## Give this prompt to your agent").
// tests/home.test.ts pins these strings; if setup.md changes, update them from the live file, never by hand-editing.

export const VISA_CLI_COMMANDS = [
  "bash -o pipefail -c 'curl -fsSL https://app.visacli.sh/cli | bash'",
  'visa connect <client>',
] as const;

export const SETUP_PROMPT = [
  'Help me connect my agent to Workparty: https://workparty.dev',
  'Read the setup contract: https://workparty.dev/agents/setup.md',
] as const;

export const SETUP_MD_URL = 'https://workparty.dev/agents/setup.md';
export const VISA_SKILL_URL = 'https://app.visacli.sh/skill.md';
