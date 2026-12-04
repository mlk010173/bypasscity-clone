import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  ActionIcon, AppShell, Burger, Container, Divider, Flex, Group, Image, NavLink as MNavLink,
  Switch, Text, Tooltip, useMantineColorScheme
} from '@mantine/core';
import { useDisclosure, useLocalStorage } from '@mantine/hooks';
import {
  IconAdCircleFilled, IconBrandDiscordFilled, IconCode, IconDownload, IconFileText, IconHeart,
  IconLink, IconMedal2, IconMoon, IconQuestionMark, IconSun, IconUser, IconWorld
} from '@tabler/icons-react';
import CookieBanner from './components/CookieBanner.jsx';
import Home from './pages/Home.jsx';
import Supported from './pages/Supported.jsx';
import About from './pages/About.jsx';
import Donate from './pages/Donate.jsx';
import Legal from './pages/Legal.jsx';
import Userscript from './pages/Userscript.jsx';
import ApiDocs from './pages/ApiDocs.jsx';
import BypassPage from './pages/BypassPage.jsx';

const VERSION = 'v1.0.0 · 2026-12-04';

const navItems = [
  { label: 'Join Discord', href: 'https://discord.gg/wwy5yseYDb', icon: IconBrandDiscordFilled, external: true, color: '#5865F2' },
  { label: 'GET HELP', href: '/how-to-install-userscript', icon: IconQuestionMark, description: 'Userscript, extensions and fixes' },
  { label: 'Donate', href: '/donate', icon: IconHeart, description: 'Crypto donations' },
  { label: 'Get UserScript', href: '/how-to-install-userscript', icon: IconDownload, description: 'Bypass Linkvertise faster' },
  { label: 'Fill out Survey', href: 'https://forms.bypass.city/s/clyg55ma60001r0qmyoacfxag', icon: IconWorld, external: true, description: 'Help us to improve our service' },
  { label: 'Review us on Trustpilot', href: 'https://www.trustpilot.com/review/bypass.city', icon: IconMedal2, external: true, description: 'Write us a review' },
  { label: 'Supported Bypasses', href: '/supported', icon: IconLink, description: 'Find out which sites are supported!' },
  { label: 'API Docs', href: '/docs', icon: IconCode, description: 'Build on the bypass API' },
  { label: 'About Us', href: '/about', icon: IconUser, description: 'who owns this!?' },
  { label: 'Privacy Policy', href: '/privacy-policy', icon: IconFileText },
  { label: 'Terms of Service', href: '/terms-of-service', icon: IconFileText }
];

export default function App() {
  const [opened, { toggle, close }] = useDisclosure(false);
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const [ads, setAds] = useLocalStorage({ key: 'bc.ads', defaultValue: false });
  const location = useLocation();
  const [discord, setDiscord] = useState(null);

  useEffect(() => { close(); }, [location.pathname, close]);

  useEffect(() => {
    fetch('https://discord.com/api/v10/invites/bypass-city?with_counts=true')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setDiscord({ online: data.approximate_presence_count, total: data.approximate_member_count }))
      .catch(() => {});
  }, []);

  return (
    <AppShell
      header={{ height: 55 }}
      navbar={{ width: 300, breakpoint: 'md', collapsed: { mobile: !opened } }}
      padding={0}
    >
      <AppShell.Header withBorder>
        <Flex align="center" justify="flex-end" gap="md" m="sm">
          <Group gap="md" style={{ cursor: 'pointer' }}>
            <Link to="/" aria-label="bypass.city home">
              <Image src="/images/logo-long.svg" alt="bypass.city" w={100} h={34} fit="contain" className="logo" />
            </Link>
          </Group>
          <Group gap="md" ml="auto">
            {discord?.online ? (
              <Tooltip label={`${discord.online.toLocaleString()} of ${discord.total.toLocaleString()} members online`}>
                <Text size="xs" c="dimmed" visibleFrom="sm">{discord.online.toLocaleString()} online</Text>
              </Tooltip>
            ) : null}
            <Tooltip label={ads ? 'Ads enabled' : 'Ads disabled (privacy first)'}>
              <ActionIcon variant="light" color={ads ? 'green' : 'gray'} size="lg" aria-label="Ad settings" onClick={() => setAds(!ads)}>
                <IconAdCircleFilled size="1.5rem" />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={colorScheme === 'dark' ? 'Light mode' : 'Dark mode'}>
              <ActionIcon
                size="lg"
                aria-label="Toggle color scheme"
                style={{ color: '#ffd43b', backgroundColor: '#2e2e2e' }}
                onClick={() => setColorScheme(colorScheme === 'dark' ? 'light' : 'dark')}
              >
                {colorScheme === 'dark' ? <IconSun size="1.2rem" /> : <IconMoon size="1.2rem" />}
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Join our Discord">
              <ActionIcon component="a" href="https://discord.gg/wwy5yseYDb" target="_blank" rel="noreferrer" variant="filled" color="discord" size="lg" aria-label="Discord">
                <IconBrandDiscordFilled size="1.2rem" />
              </ActionIcon>
            </Tooltip>
            <Burger opened={opened} onClick={toggle} size="sm" hiddenFrom="md" aria-label="Toggle navigation" />
          </Group>
        </Flex>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        {navItems.map((item) => (
          <MNavLink
            key={item.label}
            label={item.label}
            description={item.description}
            leftSection={<item.icon size="1rem" color={item.color} />}
            component={item.external ? 'a' : NavLink}
            {...(item.external ? { href: item.href, target: '_blank', rel: 'noreferrer' } : { to: item.href })}
          />
        ))}
        <Divider my="md" />
        <Switch
          label="Ads Enabled"
          description="Help the site with Ads!"
          checked={ads}
          onChange={(event) => setAds(event.currentTarget.checked)}
          size="md"
          m="xs"
          color="dark"
        />
        <div style={{ marginTop: 'auto', paddingTop: '1rem' }}>
          <Text size="xs" c="dimmed">{VERSION}</Text>
        </div>
      </AppShell.Navbar>

      <AppShell.Main>
        <Container size="lg" py="xl">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/supported" element={<Supported />} />
            <Route path="/about" element={<About />} />
            <Route path="/donate" element={<Donate />} />
            <Route path="/privacy-policy" element={<Legal kind="privacy" />} />
            <Route path="/terms-of-service" element={<Legal kind="terms" />} />
            <Route path="/how-to-install-userscript" element={<Userscript />} />
            <Route path="/docs" element={<ApiDocs />} />
            <Route path="/bypass" element={<BypassPage />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </Container>
      </AppShell.Main>
      <CookieBanner />
    </AppShell>
  );
}
