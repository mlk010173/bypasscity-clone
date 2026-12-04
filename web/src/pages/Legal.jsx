import { Anchor, Card, List, Stack, Text, Title } from '@mantine/core';

const PRIVACY = [
  ['Privacy Policy for Bypass City', [
    'At Bypass City, accessible from https://bypass.city, one of our main priorities is the privacy of our visitors. This Privacy Policy document contains types of information that is collected and recorded by Bypass City and how we use it.',
    'If you have additional questions or require more information about our Privacy Policy, do not hesitate to contact us.',
    'This Privacy Policy applies only to our online activities and is valid for visitors to our website with regards to the information that they shared and/or collect in Bypass City. This policy is not applicable to any information collected offline or via channels other than this website.'
  ]],
  ['Consent', ['By using our website, you hereby consent to our Privacy Policy and agree to its terms.']],
  ['Information we collect', [
    'The personal information that you are asked to provide, and the reasons why you are asked to provide it, will be made clear to you at the point we ask you to provide your personal information.',
    'If you contact us directly, we may receive additional information about you such as your name, email address, phone number, the contents of the message and/or attachments you may send us, and any other information you may choose to provide.'
  ]],
  ['How we use your information', [
    'We use the information we collect in various ways, including to: provide, operate, and maintain our website; improve, personalize, and expand our website; understand and analyze how you use our website; develop new products, services, features, and functionality; communicate with you for customer service and updates; find and prevent fraud.'
  ]],
  ['Log Files', [
    'Bypass City follows a standard procedure of using log files. These files log visitors when they visit websites. All hosting companies do this and a part of hosting services analytics. The information collected by log files include internet protocol (IP) addresses, browser type, Internet Service Provider (ISP), date and time stamp.'
  ]],
  ['Cookies and Web Beacons', [
    'Like any other website, Bypass City uses cookies. These cookies are used to store information including visitors preferences, and the pages on the website that the visitor accessed or visited. The information is used to optimize the users experience by customizing our web page content based on visitors browser type and/or other information.'
  ]],
  ['CCPA and GDPR rights', [
    'Every user is entitled to the following: the right to access, the right to rectification, the right to erasure, the right to restrict processing, the right to object to processing, and the right to data portability. If you make a request, we have one month to respond to you.'
  ]]
];

const TERMS = [
  ['Welcome to Bypass.city!', [
    'By using our website and any related services (collectively, the "Service"), you agree to be bound by the following Terms of Service ("TOS"). Please read them carefully before using our website. If you do not agree with any part of these terms, you may not use the Service.'
  ]],
  ['1. Acceptance of Terms', [
    'By accessing or using Bypass.city, you acknowledge that you have read, understood, and agree to be bound by these TOS. If you are using the Service on behalf of an organization or entity, you represent and warrant that you have the authority to bind such organization or entity to these TOS.'
  ]],
  ['2. Use of the Service', [
    '2.1. Bypass.city provides tools and resources to assist users in bypassing certain restrictions or limitations on the internet. The use of these tools is at your own risk and discretion.',
    '2.2. You acknowledge and agree that Bypass.city is not responsible for how you use the Service or the consequences of your actions while using it.',
    '2.3. You understand that the internet can be an unpredictable environment, and Bypass.city does not guarantee continuous or uninterrupted access to the Service. We reserve the right to suspend or terminate the Service at any time for any reason without prior notice.'
  ]],
  ['3. User Responsibilities', [
    '3.1. You are solely responsible for your use of the Service, including any content, information, or data you access or transmit through it.',
    '3.2. You must not use the Service for any unlawful or unauthorized purposes. You agree to comply with all applicable laws, regulations, and third-party agreements when using the Service.',
    '3.3. You are prohibited from attempting to gain unauthorized access to any part of the Service, its servers, or any networks connected to the Service.',
    '3.4. You agree not to use the Service in any manner that could disable, overburden, damage, or impair the Service or interfere with any other partys use of the Service.'
  ]],
  ['4. Intellectual Property', [
    '4.1. All content, materials, and information available on Bypass.city, including but not limited to text, graphics, logos, images, software, and audio, are the property of Bypass.city or its licensors and are protected by intellectual property laws.',
    '4.2. You may not modify, reproduce, distribute, or create derivative works based on the content without prior written consent.'
  ]],
  ['5. Disclaimer of Warranties', [
    'The Service is provided "as is" and "as available" without warranties of any kind, either express or implied, including but not limited to warranties of merchantability, fitness for a particular purpose, or non-infringement.'
  ]],
  ['6. Limitation of Liability', [
    'In no event shall Bypass.city be liable for any indirect, incidental, special, consequential, or punitive damages arising out of or related to your use of the Service.'
  ]]
];

export default function Legal({ kind }) {
  const sections = kind === 'privacy' ? PRIVACY : TERMS;
  return (
    <Stack gap="md">
      <Title order={2}>{kind === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}</Title>
      <Text size="xs" c="dimmed">
        Cloned template from the public site. Review it with your own counsel before running this in production.
      </Text>
      {sections.map(([heading, paragraphs]) => (
        <Card key={heading} withBorder radius="md" padding="lg">
          <Title order={4} mb={6}>{heading}</Title>
          {paragraphs.map((paragraph) => (
            <Text key={paragraph} size="sm" c="dimmed" mb={6}>{paragraph}</Text>
          ))}
        </Card>
      ))}
      <Text size="sm">
        Questions? Reach the original project at <Anchor href="https://wiki.bypass.city" target="_blank" rel="noreferrer">wiki.bypass.city</Anchor>.
      </Text>
    </Stack>
  );
}
