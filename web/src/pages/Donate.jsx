import { Badge, Card, CopyButton, Group, Stack, Text, TextInput, Title, Tooltip, ActionIcon, Button } from '@mantine/core';
import { IconCopy, IconHeart } from '@tabler/icons-react';

const WALLETS = [
  { coin: 'Bitcoin', ticker: 'BTC', color: 'orange', address: 'bc1qhqwukjwk6qel2yzx6g5ndj6xsauqc52ft4qj2n' },
  { coin: 'Monero', ticker: 'XMR', color: 'grape', address: '47QktJGGD4P1nu4hwJ2wUEh52hbQwPLH6BofPSaW35K12xcPpG35V7B5iLyW2MHzujX6roQLxccDk8LwJ8tYC1LH4GdATcq' },
  { coin: 'Ethereum', ticker: 'ETH', color: 'indigo', address: '0xC655e589D5b0D475FB6D2697029B081CD96CAd04' }
];

export default function Donate() {
  return (
    <Stack gap="md">
      <div>
        <Title order={2}>Support us by donating!</Title>
        <Text c="dimmed" size="sm" mt={4}>
          Donations pay for servers and keep the bypasses free and unrestricted for everyone.
        </Text>
      </div>
      {WALLETS.map((wallet) => (
        <Card key={wallet.ticker} withBorder radius="md" padding="lg">
          <Group justify="space-between" mb="xs">
            <Group gap="xs">
              <IconHeart size="1rem" />
              <Text fw={600}>{wallet.coin}</Text>
              <Badge size="xs" variant="light" color={wallet.color}>{wallet.ticker}</Badge>
            </Group>
            <CopyButton value={wallet.address} timeout={1500}>
              {({ copied, copy }) => (
                <Tooltip label={copied ? 'Copied' : 'Copy address'}>
                  <Button size="compact-xs" variant="light" leftSection={<IconCopy size="0.8rem" />} onClick={copy}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </Tooltip>
              )}
            </CopyButton>
          </Group>
          <TextInput readOnly value={wallet.address} className="mono" onFocus={(event) => event.currentTarget.select()} />
        </Card>
      ))}
    </Stack>
  );
}
