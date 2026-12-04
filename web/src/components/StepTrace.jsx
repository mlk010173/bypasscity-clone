import { Badge, Collapse, Group, Paper, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconLoader2 } from '@tabler/icons-react';

const stageColor = {
  detect: 'grape', fetch: 'blue', redirect: 'cyan', extract: 'teal', api: 'indigo',
  paste: 'lime', browser: 'orange', cache: 'gray', resolved: 'green', done: 'green'
};

export default function StepTrace({ steps = [], status, elapsed }) {
  if (!steps.length && status !== 'running') return null;
  return (
    <Paper withBorder p="sm" radius="md" mt="md">
      <Group justify="space-between" mb={4}>
        <Text size="xs" fw={600} c="dimmed">Live trace</Text>
        <Group gap={6}>
          <Badge size="xs" variant="light" color={status === 'error' ? 'red' : status === 'running' ? 'blue' : 'green'}>
            {status === 'running' ? 'working' : status === 'error' ? 'failed' : 'done'}
          </Badge>
          {typeof elapsed === 'number' ? <Text size="xs" c="dimmed">{elapsed} ms</Text> : null}
        </Group>
      </Group>
      <Stack gap={2}>
        {steps.map((step) => (
          <Group key={step.step} gap={6} wrap="nowrap" className="step-row">
            {status === 'running' && step.step === steps.length ? (
              <IconLoader2 size="0.8rem" className="spin" />
            ) : (
              <IconCheck size="0.8rem" color="var(--mantine-color-teal-5)" />
            )}
            <Badge size="xs" variant="dot" color={stageColor[step.stage] || 'gray'}>{step.stage}</Badge>
            <Text size="xs" c="dimmed" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {step.message}
            </Text>
            <Text size="xs" c="dimmed" ml="auto">{step.at}ms</Text>
          </Group>
        ))}
      </Stack>
    </Paper>
  );
}
