import { Anchor, Button, Card, Grid, Group, List, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconBrandGithub, IconCircleCheck, IconKey, IconSignature } from '@tabler/icons-react';

const VALUES = [
  'The internet should be free from coercive advertising',
  'Tools should serve users, not exploit them',
  "Privacy and anonymity are not optional — they're essential",
  'People have the right to choose not be subjugated to ads and malware'
];

export default function About() {
  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>About the Creator</Title>
        <Text c="dimmed" size="sm" mt={4}>Building privacy-first tools for a better web experience</Text>
      </div>

      <Card withBorder radius="md" padding="xl">
        <Title order={3}>Who Am I?</Title>
        <Text size="sm" c="dimmed" mb="xs">The story behind Bypass.City</Text>
        <Text size="sm">
          Bypass.City is built and maintained by me, das. This page shares a bit about the motivation behind the project,
          the values that drive it.
        </Text>
        <Text size="sm" mt="sm">
          I&apos;m a developer focused on building robust privacy tools and bypass systems that give users control over how they
          navigate the web. Bypass.City was born out of frustration with deceptive ad infrastructure and a desire to simplify
          access to what people actually want — without detours, malware, or manipulation.
        </Text>
      </Card>

      <Card withBorder radius="md" padding="xl">
        <Title order={3}>Core Values</Title>
        <Text size="sm" c="dimmed" mb="sm">The principles that guide this project</Text>
        <Text size="sm" mb="sm">Everything about this project is built around a few core beliefs:</Text>
        <List spacing="xs" center icon={<ThemeIcon color="teal" size={22} radius="xl"><IconCircleCheck size="0.9rem" /></ThemeIcon>}>
          {VALUES.map((value) => <List.Item key={value}><Text size="sm">{value}</Text></List.Item>)}
        </List>
      </Card>

      <Card withBorder radius="md" padding="xl">
        <Title order={3}>Author Verification</Title>
        <Text size="sm" c="dimmed" mb="sm">Cryptographic proof of authenticity</Text>
        <Text size="sm" mb="md">
          Click the buttons below to access the public key, the raw text of this article, and the associated PGP signature for this message.
        </Text>
        <Group>
          <Button component="a" href="https://wiki.bypass.city" target="_blank" rel="noreferrer" variant="light" leftSection={<IconKey size="1rem" />}>View PGP Key</Button>
          <Button component="a" href="https://wiki.bypass.city" target="_blank" rel="noreferrer" variant="light" leftSection={<IconSignature size="1rem" />}>PGP Signature</Button>
        </Group>
        <Text size="sm" mt="md">
          Future blogs and technical breakdowns will be published at:{' '}
          <Anchor href="https://wiki.bypass.city" target="_blank" rel="noreferrer">wiki.bypass.city</Anchor>
        </Text>
      </Card>

      <Grid>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Card withBorder radius="md" padding="lg">
            <Group gap="xs"><IconBrandGithub size="1.1rem" /><Text fw={600} size="sm">This build</Text></Group>
            <Text size="sm" c="dimmed" mt={6}>
              Frontend cloned from the public markup, backend re-implemented from scratch with an open provider registry,
              proof-of-work instead of a third-party captcha, and zero trackers.
            </Text>
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
