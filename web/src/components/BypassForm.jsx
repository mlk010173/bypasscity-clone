import { useEffect, useState } from 'react';
import { Button, Group, Paper, Stack, Switch, Text, TextInput } from '@mantine/core';
import { IconClipboard, IconPlayerPlay, IconUserStar } from '@tabler/icons-react';

const WORDS = ['Linkvertise', 'Work.ink', 'Lootlinks', 'Sub2Unlock', 'Rekonise', 'Pastebin'];

export default function BypassForm({ value, onChange, onSubmit, running, error, autoRedirect, onAutoRedirectChange, onExample, exampleLink }) {
  const [word, setWord] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setWord((index) => (index + 1) % WORDS.length), 2600);
    return () => clearInterval(id);
  }, []);

  const submit = (event) => {
    event?.preventDefault();
    if (!running) onSubmit(value);
  };

  const fromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) { onChange(text.trim()); onSubmit(text.trim()); }
    } catch {
      onChange('');
    }
  };

  return (
    <Stack gap="md" component="form" onSubmit={submit}>
      <div>
        <p className="hero-title">
          Bypass <span className="hl">{WORDS[word]}</span>
        </p>
      </div>
      <div className="hero-glow" data-error={Boolean(error)}>
        <TextInput
          placeholder="enter a link to get started"
          size="md"
          variant="default"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          aria-label="Link to bypass"
          autoComplete="off"
          spellCheck={false}
          styles={{ input: { borderColor: '#424242' } }}
        />
      </div>
      <Button type="submit" className="gradient-btn" size="md" fullWidth loading={running} id="bypass-button">
        Bypass Link !
      </Button>
      <Group grow gap="md">
        <Button
          variant="subtle"
          size="compact-md"
          leftSection={<IconClipboard size="1rem" />}
          onClick={fromClipboard}
          type="button"
          id="clipboard-button"
        >
          From Clipboard
        </Button>
        <Group gap="xs" wrap="nowrap">
          <Switch checked={autoRedirect} onChange={(event) => onAutoRedirectChange(event.currentTarget.checked)} aria-label="Auto-Redirect" />
          <Text size="sm">Auto-Redirect</Text>
        </Group>
      </Group>
      <Paper className="example-card" p="md" radius="md">
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <IconUserStar size="1.6rem" color="var(--mantine-color-teal-4)" />
          <div>
            <Text fw={600} size="sm">Try an example link!</Text>
            <Text size="xs" c="dimmed">We can bypass links most other bypasses can&apos;t.</Text>
            <Button
              variant="subtle"
              size="compact-xs"
              mt={6}
              leftSection={<IconPlayerPlay size="0.8rem" />}
              onClick={() => { onChange(exampleLink); onSubmit(exampleLink); }}
              type="button"
            >
              Try the Example!
            </Button>
          </div>
        </Group>
      </Paper>
    </Stack>
  );
}
