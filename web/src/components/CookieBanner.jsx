import { useEffect, useState } from 'react';
import { Anchor, Button, Paper, Text } from '@mantine/core';
import { Link } from 'react-router-dom';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    try { setVisible(localStorage.getItem('bc.cookies') !== 'ok'); } catch { setVisible(true); }
  }, []);
  if (!visible) return null;
  const accept = () => {
    try { localStorage.setItem('bc.cookies', 'ok'); } catch { /* ignore */ }
    setVisible(false);
  };
  return (
    <Paper className="cookie-card" withBorder shadow="md" p="md" radius="md">
      <Text size="xs">
        By using this website you agree to the use of 3rd-party cookies and our{' '}
        <Anchor component={Link} to="/terms-of-service" size="xs">Terms of Service</Anchor>. Find out more at our{' '}
        <Anchor component={Link} to="/privacy-policy" size="xs">Privacy Policy</Anchor>
      </Text>
      <Button mt="sm" size="xs" onClick={accept} fullWidth>Okay</Button>
    </Paper>
  );
}
