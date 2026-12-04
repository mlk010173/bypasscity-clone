import { useState } from 'react';
import { ActionIcon, Badge, Button, CopyButton, Group, Paper, Stack, Text, Tooltip } from '@mantine/core';
import { IconArrowRight, IconCopy, IconExternalLink, IconQrcode, IconRefresh } from '@tabler/icons-react';
import { QRCodeSVG } from 'qrcode.react';
import PasteViewer from './PasteViewer.jsx';

export default function ResultCard({ data, onRerun }) {
  const [showQr, setShowQr] = useState(false);
  if (!data?.result) return null;
  const { result, provider, durationMs, cached, hops = [] } = data;

  if (result.type === 'paste' || result.type === 'text' || result.type === 'json') {
    return (
      <Stack gap={0}>
        <Group gap="xs" mt="md">
          <Badge variant="light" color="lime">{result.type}</Badge>
          {provider ? <Badge variant="light">{provider.name}</Badge> : null}
          <Text size="xs" c="dimmed">{durationMs} ms{cached ? ' · cache' : ''}{hops.length ? ` · ${hops.length} hop(s)` : ''}</Text>
        </Group>
        <PasteViewer result={result} />
      </Stack>
    );
  }

  const url = result.url;
  return (
    <Paper withBorder radius="md" p="md" mt="md">
      <Group justify="space-between" mb="xs" wrap="wrap">
        <Group gap="xs">
          <Badge variant="light" color="teal">destination</Badge>
          {provider ? <Badge variant="light">{provider.name}</Badge> : null}
          <Text size="xs" c="dimmed">{durationMs} ms{cached ? ' · cache' : ''}{hops.length ? ` · ${hops.length} hop(s)` : ''}</Text>
        </Group>
        <Group gap={6}>
          {onRerun ? (
            <Tooltip label="Bypass again (no cache)">
              <ActionIcon variant="light" onClick={onRerun} aria-label="Bypass again"><IconRefresh size="1rem" /></ActionIcon>
            </Tooltip>
          ) : null}
          <Tooltip label="Show QR code">
            <ActionIcon variant="light" onClick={() => setShowQr(!showQr)} aria-label="QR code"><IconQrcode size="1rem" /></ActionIcon>
          </Tooltip>
          <CopyButton value={url} timeout={1500}>
            {({ copied, copy }) => (
              <Tooltip label={copied ? 'Copied' : 'Copy link'}>
                <ActionIcon variant="light" onClick={copy} aria-label="Copy link"><IconCopy size="1rem" /></ActionIcon>
              </Tooltip>
            )}
          </CopyButton>
          <Button component="a" href={url} target="_blank" rel="noreferrer" size="xs" className="gradient-btn" rightSection={<IconArrowRight size="0.9rem" />}>
            Open link
          </Button>
        </Group>
      </Group>
      <Text className="mono">{url}</Text>
      {result.note ? <Text size="xs" c="dimmed" mt={6}>{result.note}</Text> : null}
      {showQr ? (
        <Group justify="center" mt="md">
          <Paper p="sm" bg="white" radius="sm"><QRCodeSVG value={url} size={168} /></Paper>
        </Group>
      ) : null}
      {hops.length ? (
        <Stack gap={2} mt="sm">
          {hops.map((hop, index) => (
            <Text key={index} size="xs" c="dimmed" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {hop.status} · {hop.to}
            </Text>
          ))}
        </Stack>
      ) : null}
    </Paper>
  );
}
