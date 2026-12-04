import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { IconCircleCheck, IconSearch } from '@tabler/icons-react';
import providers from '../lib/providers.json';

const TIER_COLOR = { server: 'teal', direct: 'blue', browser: 'orange', unsupported: 'gray' };
const TIER_LABEL = { server: 'server', direct: 'direct', browser: 'browser', unsupported: 'soon' };

export default function Supported() {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');

  const rows = useMemo(
    () =>
      providers.filter((provider) => {
        const matchesQuery = provider.name.toLowerCase().includes(query.toLowerCase()) || provider.domains.some((d) => d.includes(query.toLowerCase()));
        const matchesTier = tier === 'all' || provider.tier === tier;
        return matchesQuery && matchesTier;
      }),
    [query, tier]
  );

  const counts = providers.reduce((acc, provider) => { acc[provider.tier] = (acc[provider.tier] || 0) + 1; return acc; }, {});

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>Supported Websites</Title>
        <Text c="dimmed" size="sm" mt={4}>
          With our custom backend we are able to support a big variety of websites and skip them in seconds.
        </Text>
        <Group gap="xs" mt="sm">
          <Badge variant="light" color="teal">{counts.server || 0} server-side</Badge>
          <Badge variant="light" color="blue">{counts.direct || 0} direct redirects</Badge>
          <Badge variant="light" color="orange">{counts.browser || 0} need the browser engine</Badge>
          <Badge variant="light" color="gray">{providers.length} total</Badge>
        </Group>
      </div>

      <Group gap="sm" wrap="wrap">
        <TextInput
          placeholder="search a site or domain"
          leftSection={<IconSearch size="0.9rem" />}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          style={{ flex: 1, minWidth: 220 }}
        />
        <SegmentedControl
          value={tier}
          onChange={setTier}
          data={[
            { label: 'All', value: 'all' },
            { label: 'Server', value: 'server' },
            { label: 'Direct', value: 'direct' },
            { label: 'Browser', value: 'browser' }
          ]}
        />
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
        {rows.map((provider) => (
          <Paper key={provider.id} withBorder p="sm" radius="md">
            <Group gap={8} wrap="nowrap">
              <IconCircleCheck size="1rem" color="var(--mantine-color-teal-5)" />
              <Text size="sm" fw={500} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{provider.name}</Text>
              <Badge size="xs" variant="light" color={TIER_COLOR[provider.tier]} ml="auto">{TIER_LABEL[provider.tier]}</Badge>
            </Group>
            {provider.domains.length ? (
              <Text size="xs" c="dimmed" mt={4} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {provider.domains.slice(0, 3).join(' · ')}
              </Text>
            ) : null}
          </Paper>
        ))}
      </SimpleGrid>

      <Group justify="center" mt="lg">
        <Button component={Link} to="/" className="gradient-btn" size="md">Start bypassing now !</Button>
      </Group>
    </Stack>
  );
}
