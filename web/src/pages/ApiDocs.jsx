import { useEffect, useState } from 'react';
import { Alert, Badge, Card, Code, Group, Loader, Stack, Table, Text, TextInput, Title, Button } from '@mantine/core';
import { api } from '../lib/api.js';

const METHOD_COLOR = { get: 'blue', post: 'teal' };

export default function ApiDocs() {
  const [spec, setSpec] = useState(null);
  const [error, setError] = useState(null);
  const [testUrl, setTestUrl] = useState('https://tinyurl.com/yqp7ct');
  const [testResult, setTestResult] = useState(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    api.openapi().then(setSpec).catch((err) => setError(err.message));
  }, []);

  const tryIt = async () => {
    setRunning(true);
    setTestResult(null);
    try { setTestResult(await api.bypass(testUrl)); }
    catch (err) { setTestResult({ ok: false, message: err.message, code: err.code }); }
    finally { setRunning(false); }
  };

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>API</Title>
        <Text c="dimmed" size="sm" mt={4}>
          Same engine that powers the site. Rate limited, cached, and safe against SSRF.
        </Text>
      </div>

      {error ? <Alert color="red" variant="light">{error}</Alert> : null}
      {!spec && !error ? <Loader size="sm" /> : null}

      {spec ? (
        <Card withBorder radius="md" padding="lg">
          <Title order={4} mb="xs">Endpoints</Title>
          <Table striped highlightOnHover verticalSpacing="xs">
            <Table.Thead>
              <Table.Tr><Table.Th>Method</Table.Th><Table.Th>Path</Table.Th><Table.Th>What it does</Table.Th></Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {Object.entries(spec.paths).map(([path, methods]) =>
                Object.entries(methods).map(([method, definition]) => (
                  <Table.Tr key={`${method}${path}`}>
                    <Table.Td><Badge size="xs" variant="light" color={METHOD_COLOR[method] || 'gray'}>{method.toUpperCase()}</Badge></Table.Td>
                    <Table.Td><Code>{path}</Code></Table.Td>
                    <Table.Td><Text size="sm">{definition.summary}</Text></Table.Td>
                  </Table.Tr>
                ))
              )}
            </Table.Tbody>
          </Table>
        </Card>
      ) : null}

      <Card withBorder radius="md" padding="lg">
        <Title order={4} mb="xs">Try it</Title>
        <Group align="flex-end" gap="sm">
          <TextInput label="Link" value={testUrl} onChange={(event) => setTestUrl(event.currentTarget.value)} style={{ flex: 1 }} />
          <Button onClick={tryIt} loading={running} className="gradient-btn">POST /api/bypass</Button>
        </Group>
        {testResult ? <Code block mt="md" style={{ maxHeight: 320, overflow: 'auto' }}>{JSON.stringify(testResult, null, 2)}</Code> : null}
      </Card>

      <Card withBorder radius="md" padding="lg">
        <Title order={4} mb="xs">curl</Title>
        <Code block>
{`curl -X POST http://localhost:8787/api/bypass \\
  -H 'Content-Type: application/json' \\
  -d '{"url":"https://linkvertise.com/329510/test-it-out/1"}'`}
        </Code>
        <Text size="xs" c="dimmed" mt="sm">
          Set REQUIRE_POW=true to require the proof-of-work challenge from /api/challenge (sent back in the X-Pow header).
        </Text>
      </Card>
    </Stack>
  );
}
