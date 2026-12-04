import { useMemo, useState } from 'react';
import { ActionIcon, Button, CopyButton, Group, Paper, Switch, Text, TextInput, Tooltip } from '@mantine/core';
import { IconCopy, IconDownload, IconExternalLink, IconSearch } from '@tabler/icons-react';

function Highlighted({ text, query }) {
  const parts = useMemo(() => {
    if (!query) return [text];
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return text.split(new RegExp(`(${escaped})`, 'gi'));
  }, [text, query]);
  return (
    <>
      {parts.map((part, index) =>
        query && part.toLowerCase() === query.toLowerCase() ? <mark key={index}>{part}</mark> : <span key={index}>{part}</span>
      )}
    </>
  );
}

export default function PasteViewer({ result }) {
  const [wrap, setWrap] = useState(true);
  const [query, setQuery] = useState('');
  const content = result.content || '';
  const download = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `paste-${Date.now()}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Paper withBorder radius="md" p="md" mt="md">
      <Group justify="space-between" mb="sm" wrap="wrap">
        <Group gap="xs">
          <Text fw={600} size="sm">{result.title || result.provider || 'Paste'}</Text>
          <Text size="xs" c="dimmed">
            {(result.lines || content.split('\n').length).toLocaleString()} lines ·{' '}
            {((result.bytes || new Blob([content]).size) / 1024).toFixed(1)} KB
          </Text>
        </Group>
        <Group gap={6}>
          <CopyButton value={content} timeout={1500}>
            {({ copied, copy }) => (
              <Tooltip label={copied ? 'Copied' : 'Copy paste'}>
                <ActionIcon variant="light" onClick={copy} aria-label="Copy paste"><IconCopy size="1rem" /></ActionIcon>
              </Tooltip>
            )}
          </CopyButton>
          <Tooltip label="Download .txt">
            <ActionIcon variant="light" onClick={download} aria-label="Download paste"><IconDownload size="1rem" /></ActionIcon>
          </Tooltip>
          {result.source ? (
            <Tooltip label="Open original">
              <ActionIcon component="a" href={result.source} target="_blank" rel="noreferrer" variant="light" aria-label="Open original">
                <IconExternalLink size="1rem" />
              </ActionIcon>
            </Tooltip>
          ) : null}
        </Group>
      </Group>
      <Group gap="sm" mb="xs">
        <TextInput
          size="xs"
          placeholder="search inside the paste"
          leftSection={<IconSearch size="0.8rem" />}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          style={{ flex: 1 }}
        />
        <Switch size="xs" label="Wrap" checked={wrap} onChange={(event) => setWrap(event.currentTarget.checked)} />
      </Group>
      <pre className="paste-body" data-wrap={wrap}><code><Highlighted text={content} query={query} /></code></pre>
    </Paper>
  );
}
