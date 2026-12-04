import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Anchor, Button, Group, Stack, Text, Title } from '@mantine/core';
import { IconAlertCircle, IconArrowLeft } from '@tabler/icons-react';
import StepTrace from '../components/StepTrace.jsx';
import ResultCard from '../components/ResultCard.jsx';
import { useBypass } from '../lib/useBypass.js';

export default function BypassPage() {
  const [params] = useSearchParams();
  const target = params.get('bypass') || '';
  const { status, steps, result, error, run } = useBypass();
  const started = useRef('');

  useEffect(() => {
    if (target && started.current !== target) {
      started.current = target;
      run(target);
    }
  }, [target, run]);

  return (
    <Stack gap="md">
      <Title order={2}>{status === 'running' ? 'Bypass in Progress' : status === 'error' ? 'Bypass failed' : 'Bypass result'}</Title>
      <Text size="sm" c="dimmed" className="mono">{target}</Text>
      <StepTrace steps={steps} status={status} elapsed={steps.at(-1)?.at} />
      {error ? <Alert color="red" variant="light" icon={<IconAlertCircle size="1rem" />}>{error.message}</Alert> : null}
      {status === 'done' && result ? <ResultCard data={result} onRerun={() => run(target, { nocache: true })} /> : null}
      <Group>
        <Button component={Link} to="/" variant="light" leftSection={<IconArrowLeft size="1rem" />}>Bypass another link</Button>
        {result?.result?.url ? <Anchor href={result.result.url} target="_blank" rel="noreferrer" size="sm">open destination</Anchor> : null}
      </Group>
    </Stack>
  );
}
