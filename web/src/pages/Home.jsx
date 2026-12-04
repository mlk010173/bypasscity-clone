import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Accordion, Alert, Anchor, Badge, Button, Card, Grid, Group, List, Paper, ScrollArea, Stack, Text, Textarea, ThemeIcon, Title
} from '@mantine/core';
import { IconAlertCircle, IconBolt, IconCircleCheck, IconExternalLink, IconHeart, IconHistory, IconLink, IconRocket } from '@tabler/icons-react';
import { useLocalStorage } from '@mantine/hooks';
import BypassForm from '../components/BypassForm.jsx';
import StepTrace from '../components/StepTrace.jsx';
import ResultCard from '../components/ResultCard.jsx';
import { useBypass } from '../lib/useBypass.js';
import { readHistory, clearHistory } from '../lib/history.js';
import providers from '../lib/providers.json';

const EXAMPLE = 'https://linkvertise.com/329510/test-it-out/1';
const FAQ = [
  ['What Ad-Link sites are supported ?', ['We support many different Sites', 'Including, linkvertise', '... but also many others, like: Ad-Maven, adf.ly, AdFoc.us, AdShrink.it, boost.ink, BoostFusedGT, leasurepartment.xyz, LetsBoost MediaBooster, Rekonise, shorte.st/sh.st, Social Unlocks, Sub2Get, Sub2Unlock.com, Sub2Unlock.net and many more. Every ad-link site under the sun is probably supported and can be bypassed.']],
  ['Are bypasses restricted ?', ['No they are not!', 'We do not restrict any bypasses. You can bypass as many links as you want without any restrictions. We do not have any IP restrictions or any other restrictions. You can bypass as many links as you want.']],
  ['How does it work ?', ['Bypass linkvertise in just a few clicks. Insert your link and enjoy the result. Our process makes it extremely easy to reach your destination quickly. No endless and anoying steps to get to your destination. Just one click and you are done.']],
  ['Do we support Pastes ?', ['Yes we do. For linkvertise or other sites we will show you the pastes content after you bypassed the link. No extra steps needed. We also extract direct paste data from some common paste sites like pastebin.com, rentry.co, pastelink.com, justpaste.it ... the list goes on. Over 30 in total !']],
  ['What if I get an error ?', ["Don't worry. If you get an error, just try again. If the error persists, check if you entered the correct link.", 'Other reasons may be that the site you are trying to bypass is not supported, the ad-link site you are trying to bypass is down or the link got removed.']],
  ['Do we show ads ?', ['We show ads to help us pay for server costs and other expenses. This build ships with zero trackers and the ad slot is off by default.']],
  ['How can I help ?', ['You can help us by donating to the project, disabling your adblocker, bookmarking our page so you find us again or sharing our site with your friends.']]
];

export default function Home() {
  const [url, setUrl] = useState('');
  const [autoRedirect, setAutoRedirect] = useLocalStorage({ key: 'bc.autoredirect', defaultValue: false });
  const [batchMode, setBatchMode] = useLocalStorage({ key: 'bc.batch', defaultValue: false });
  const [batchText, setBatchText] = useState('');
  const [batchResults, setBatchResults] = useState(null);
  const { status, steps, result, error, run, history, setHistory } = useBypass();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const rows = readHistory();
    setHistory(rows);
  }, [setHistory]);

  useEffect(() => {
    if (status !== 'running') return undefined;
    const started = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - started), 100);
    return () => clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (!autoRedirect || status !== 'done' || result?.result?.type !== 'link') return undefined;
    const target = result.result.url;
    const id = setTimeout(() => { window.location.href = target; }, 1200);
    return () => clearTimeout(id);
  }, [autoRedirect, status, result]);

  const runBatch = async () => {
    const urls = batchText.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 10);
    if (!urls.length) return;
    setBatchResults({ loading: true, rows: [] });
    const { api } = await import('../lib/api.js');
    try {
      const data = await api.batch(urls);
      setBatchResults({ loading: false, rows: data.results });
    } catch (batchError) {
      setBatchResults({ loading: false, error: batchError.message, rows: [] });
    }
  };

  const supportedNames = useMemo(() => providers.map((provider) => provider.name), []);

  return (
    <Stack gap={0}>
      <Grid gutter="md" mb={50}>
        <Grid.Col span={{ base: 0, md: 3 }} />
        <Grid.Col span={{ base: 12, md: 4 }} p="md">
          <BypassForm
            value={url}
            onChange={setUrl}
            onSubmit={(value) => run(value)}
            running={status === 'running'}
            error={error}
            autoRedirect={autoRedirect}
            onAutoRedirectChange={setAutoRedirect}
            exampleLink={EXAMPLE}
          />
          <Group mt="sm" justify="center">
            <Button variant="subtle" size="compact-xs" onClick={() => setBatchMode(!batchMode)}>
              {batchMode ? 'Single link mode' : 'Batch mode (up to 10)'}
            </Button>
          </Group>
          {batchMode ? (
            <Paper withBorder p="md" radius="md" mt="sm">
              <Textarea
                minRows={3}
                autosize
                placeholder={'one link per line\nhttps://linkvertise.com/...\nhttps://work.ink/...'}
                value={batchText}
                onChange={(event) => setBatchText(event.currentTarget.value)}
              />
              <Button mt="sm" size="xs" onClick={runBatch} loading={batchResults?.loading} fullWidth className="gradient-btn">
                Bypass {batchText.split('\n').filter((l) => l.trim()).length || ''} links
              </Button>
              {batchResults?.error ? <Alert mt="sm" color="red" variant="light">{batchResults.error}</Alert> : null}
              {batchResults?.rows?.map((row) => (
                <Group key={row.input} justify="space-between" mt={6} wrap="nowrap">
                  <Text size="xs" c={row.ok ? 'teal' : 'red'} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>
                    {row.ok ? row.result?.url || row.result?.title || 'ok' : row.message}
                  </Text>
                  {row.ok && row.result?.url ? (
                    <Anchor href={row.result.url} target="_blank" rel="noreferrer" size="xs">open</Anchor>
                  ) : null}
                </Group>
              ))}
            </Paper>
          ) : null}

          <StepTrace steps={steps} status={status} elapsed={elapsed} />
          {error ? (
            <Alert mt="md" color="red" variant="light" icon={<IconAlertCircle size="1rem" />}>
              {error.message}
            </Alert>
          ) : null}
          {status === 'done' && result ? (
            <ResultCard data={result} onRerun={() => run(result.input, { nocache: true })} />
          ) : null}
        </Grid.Col>
        <Grid.Col span={{ base: 0, md: 3 }} />
      </Grid>

      {history.length ? (
        <Paper withBorder p="md" radius="md" mb="xl">
          <Group justify="space-between" mb="xs">
            <Group gap={6}><IconHistory size="1rem" /><Text size="sm" fw={600}>Recent bypasses</Text></Group>
            <Button variant="subtle" size="compact-xs" onClick={() => setHistory(clearHistory())}>clear</Button>
          </Group>
          <Stack gap={4}>
            {history.slice(0, 6).map((row) => (
              <Group key={row.input} justify="space-between" wrap="nowrap">
                <Text size="xs" c="dimmed" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '60%' }}>
                  {row.provider ? `${row.provider} · ` : ''}{row.input}
                </Text>
                <Group gap="xs">
                  <Badge size="xs" variant="light" color={row.type === 'paste' ? 'lime' : 'teal'}>{row.type || 'link'}</Badge>
                  <Anchor component="button" type="button" size="xs" onClick={() => { setUrl(row.input); run(row.input); }}>run again</Anchor>
                </Group>
              </Group>
            ))}
          </Stack>
        </Paper>
      ) : null}

      <Grid gutter="xl" mb="xl">
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card withBorder radius="md" padding="xl" shadow="md" h="100%">
            <Group gap="md" align="center" wrap="wrap">
              <IconLink size="2.5rem" color="var(--mantine-color-blue-6)" stroke={2} />
              <Anchor component={Link} to="/supported" underline="never">
                <Text fz="xl" fw={500} mt="xs">
                  Supported Websites <IconExternalLink size="1rem" style={{ display: 'inline' }} />
                </Text>
              </Anchor>
            </Group>
            <ScrollArea className="provider-scroll" mt="sm" type="auto">
              <List spacing="xs" size="sm" center icon={<ThemeIcon color="teal" size={24} radius="xl"><IconCircleCheck size="1rem" /></ThemeIcon>}>
                {supportedNames.slice(0, 40).map((name) => <List.Item key={name}>{name}</List.Item>)}
              </List>
            </ScrollArea>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card withBorder radius="md" padding="xl" shadow="md" h="100%">
            <IconBolt size="3rem" color="var(--mantine-color-blue-6)" stroke={2} />
            <Text fz="lg" fw={500} mt="md">Instant Response</Text>
            <Text fz="sm" c="dimmed" mt="sm">
              bypass.city is a fast and responsive service that will get you the link you need in no time!
              <b> The bypass is instant and the link is ready to be used.</b>
            </Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card withBorder radius="md" padding="xl" shadow="md" h="100%">
            <IconRocket size="3rem" color="var(--mantine-color-blue-6)" stroke={2} />
            <Text fz="lg" fw={500} mt="md">Quick and Easy</Text>
            <Text fz="sm" c="dimmed" mt="sm">bypass.city is a simple and easy to use service that will bypass supported link shorteners in no time!</Text>
          </Card>
        </Grid.Col>
      </Grid>

      <Title order={3} ta="center" mb="xl" mt="lg">Frequently Asked Questions</Title>
      <Accordion defaultValue="faq-0" variant="contained" mb="xl">
        {FAQ.map(([question, answers], index) => (
          <Accordion.Item key={question} value={`faq-${index}`}>
            <Accordion.Control>{question}</Accordion.Control>
            <Accordion.Panel>
              {answers.map((answer) => <Text key={answer} mb={6}>{answer}</Text>)}
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>

      <Group justify="center" mb="xl">
        <Button component={Link} to="/donate" variant="light" leftSection={<IconHeart size="1rem" />}>Donate</Button>
      </Group>
    </Stack>
  );
}
