import { Accordion, Alert, Button, Card, Group, List, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconDownload } from '@tabler/icons-react';

export default function Userscript() {
  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Bypass Userscript</Title>
        <Text c="dimmed" size="sm">for bypass.city</Text>
      </div>

      <Card withBorder radius="md" padding="xl">
        <Group>
          <Button component="a" href="/userscript/bypass.user.js" leftSection={<IconDownload size="1rem" />} className="gradient-btn">
            Install Userscript
          </Button>
        </Group>
        <Alert mt="md" color="yellow" variant="light" icon={<IconAlertTriangle size="1rem" />}>
          You need a Userscript-Extension to use our userscript! Instructions are below!
        </Alert>
        <Text size="sm" mt="md">
          Speed up the Linkvertise bypass process by installing the bypass userscript. The userscript adds a
          &quot;Bypass with bypass.city&quot; button on supported ad-link pages and opens the resolved destination for you.
        </Text>
      </Card>

      <Title order={3}>How to install a Userscript-Extension for your Browser ?</Title>
      <Text size="sm" c="dimmed">
        User scripts enhance web browsing by customizing the appearance and functionality of websites, but they require
        userscript extensions to run because browsers do not natively execute these scripts.
      </Text>

      <Accordion variant="contained" defaultValue="desktop">
        <Accordion.Item value="desktop">
          <Accordion.Control>Desktop</Accordion.Control>
          <Accordion.Panel>
            <Text size="sm">If not already installed, install a userscript manager like Violentmonkey or Tampermonkey for your browser.</Text>
            <Group mt="sm">
              <Button component="a" href="https://addons.mozilla.org/firefox/addon/violentmonkey/" target="_blank" rel="noreferrer" variant="light" size="xs">Firefox Addon</Button>
              <Button component="a" href="https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo" target="_blank" rel="noreferrer" variant="light" size="xs">Chrome Extension</Button>
              <Button component="a" href="https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd" target="_blank" rel="noreferrer" variant="light" size="xs">Edge Extension</Button>
            </Group>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="android">
          <Accordion.Control>Android</Accordion.Control>
          <Accordion.Panel>
            <Text size="sm">On Android, you can use Firefox Mobile or Kiwi Browser to install a Userscript Manager.</Text>
            <List size="sm" mt="xs">
              <List.Item>Firefox Mobile supports some Extensions, including Tampermonkey.</List.Item>
              <List.Item>Kiwi Browser is a Chromium based browser that supports extensions from the Chrome Web Store.</List.Item>
            </List>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="ios">
          <Accordion.Control>iPhone / iPad</Accordion.Control>
          <Accordion.Panel>
            <Text size="sm">Install the Userscript Extension from the App Store and continue with the next step.</Text>
            <Button component="a" href="https://apps.apple.com/app/userscripts/id1463298887" target="_blank" rel="noreferrer" variant="light" size="xs" mt="sm">Safari Extension</Button>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>

      <Text size="sm" c="dimmed">
        After installing any one of the extensions listed above you can install the userscript on the top of this page. If the
        installation was successful, after reloading the page, you should see a message at the top. Happy bypassing!
      </Text>
    </Stack>
  );
}
