export interface QuestChoice {
  value: string;
  label: string;
  detail: string;
}

export interface QuestHint {
  category: string;
  steps: readonly string[];
  command?: string;
  quickNote: string;
}

export interface QuestDefinition {
  num: number;
  phase: string;
  title: string;
  tool: string;
  manualSectionId: string;
  briefing: string;
  targetSite?: string;
  intelLabel?: string;
  intelBlock?: string;
  objective: string;
  speechText: string;
  inputLabel: string;
  inputHint: string;
  inputPlaceholder: string;
  choices?: readonly QuestChoice[];
  expectedAnswer?: string;
  requireExact: boolean;
  prevUrl: string;
  nextUrl: string;
  hasTerminal: boolean;
  hint: QuestHint;
}

export const QUESTS: readonly QuestDefinition[] = [
  {
    num: 1,
    phase: 'Reconnaissance',
    title: 'Search Engines & GHDB Dorking',
    tool: 'GHDB',
    manualSectionId: 'google-dorks',
    briefing:
      'Audit a training archive for exposed directory listings passively without touching the target host. Review the GHDB operator matrix below and select the query that surfaces open directory indexes containing booking logs.',
    intelLabel: 'Exploit-DB GHDB Category Reference',
    intelBlock: [
      'Sensitive Directories         -> intitle:"Index of"',
      'Files Containing Juicy Info   -> ext:log | ext:bak | "confirmation"',
      'Files Containing Usernames    -> inurl:users | filetype:csv',
      'Files Containing Passwords    -> "DB_PASSWORD" | filetype:env',
    ].join('\n'),
    objective: 'Select the passive Google Dork query that targets exposed directory listings on archive.terra01.local',
    speechText:
      'Task 1: Search engines and GHDB dorking. Select the passive search query that locates exposed directory listings containing booking records on the target domain.',
    inputLabel: 'Select the matching dork query',
    inputHint: 'Choose the passive search directive (avoid active network probes).',
    inputPlaceholder: 'Select an option',
    choices: [
      {
        value: 'A',
        label: 'intitle:"Index of" site:archive.terra01.local "bookings"',
        detail: 'Combines Sensitive Directories title operator with domain scoping and keyword filtering.',
      },
      {
        value: 'B',
        label: 'ping -c 4 archive.terra01.local',
        detail: 'Sends ICMP echo requests directly to check host reachability.',
      },
      {
        value: 'C',
        label: 'nmap -sV -p 80,443 archive.terra01.local',
        detail: 'Actively probes TCP ports and service banners on the host.',
      },
      {
        value: 'D',
        label: 'medusa -h archive.terra01.local -M ssh',
        detail: 'Performs parallel login auditing against an SSH service.',
      },
    ],
    expectedAnswer: 'A',
    requireExact: true,
    prevUrl: '/dashboard',
    nextUrl: '/quest/2',
    hasTerminal: false,
    hint: {
      category: 'Sensitive Directories · GHDB',
      steps: [
        'On Exploit-DB GHDB, look under Sensitive Directories or Files Containing Juicy Info.',
        'Use intitle:"Index of" to match open web server directory listings indexed by search engines.',
        'Pair site:<domain> with a target keyword so the query stays passive and domain-scoped.',
      ],
      command: 'intitle:"Index of" site:archive.terra01.local "bookings"',
      quickNote:
        'Search engine dorking is passive reconnaissance: it queries public search indexes without sending packets to the target server.',
    },
  },
  {
    num: 2,
    phase: 'Reconnaissance',
    title: 'Mirroring and Downloading',
    tool: 'httrack',
    manualSectionId: 'httrack',
    briefing:
      'Evaluate your reconnaissance workflow by mirroring and inspecting a target site offline using httrack or an equivalent website copier in the terminal below.',
    objective: 'Run httrack or a site copier via the PTY shell and record your finding',
    speechText:
      'Task 2: Mirroring and downloading. Mirror and download your target site using httrack in the integrated terminal.',
    inputLabel: 'Mirrored target or finding',
    inputHint: 'Record the mirrored domain or local output directory path.',
    inputPlaceholder: 'Enter mirrored site or finding',
    requireExact: false,
    prevUrl: '/quest/1',
    nextUrl: '/quest/3',
    hasTerminal: true,
    hint: {
      category: 'Site Mirroring · httrack',
      steps: [
        'Run httrack in the embedded PTY shell and enter a project name.',
        'Choose a local base path (e.g., ~/websites/) and enter the target URL.',
        'Select Action 1 (Mirror Web Site(s)) and inspect the downloaded index.html offline.',
      ],
      command: 'httrack https://example.com -O ./mirror-output',
      quickNote:
        'Mirroring lets you inspect client HTML, comments, and routes offline without repeatedly probing the live server.',
    },
  },
  {
    num: 3,
    phase: 'Reconnaissance',
    title: 'Getting Emails',
    tool: 'theHarvester',
    manualSectionId: 'harvester',
    briefing:
      'Use theHarvester OSINT tool to enumerate public email addresses associated with the target domain.',
    targetSite: 'www.amazon.ae',
    objective: 'Discover email addresses matching ******@amazon.com',
    speechText:
      'Task 3: Getting emails. Use the Harvester tool to find local email addresses from www.amazon.ae.',
    inputLabel: 'Discovered email address',
    inputHint: 'Enter an enumerated address from the target domain.',
    inputPlaceholder: 'e.g., contact@amazon.com',
    requireExact: false,
    prevUrl: '/quest/2',
    nextUrl: '/Chapter2/index.html',
    hasTerminal: false,
    hint: {
      category: 'Email Enumeration · theHarvester',
      steps: [
        'Run theHarvester specifying the target domain (-d), result limit (-l), and search source (-b).',
        'Review harvested email patterns and subdomains returned from public search engines.',
      ],
      command: 'theHarvester -d www.amazon.ae -l 10 -b duckduckgo',
      quickNote:
        'Repeated automated queries from one IP can trigger search-engine rate limiting or CAPTCHAs; rotate sources or limit batch sizes.',
    },
  },
  {
    num: 4,
    phase: 'Scanning',
    title: 'Ping Sweep',
    tool: 'ICMP Ping',
    manualSectionId: 'ping-sweep',
    briefing:
      'Following the recent intrusion, higher authorities assigned backup systems since existing hosts may be compromised. Sweep the candidate IP addresses to verify which host responds.',
    intelLabel: 'Candidate IP Addresses',
    intelBlock: '190.2.131.205\n19.2.11.5',
    objective: 'Scan both IP addresses and identify the reachable system',
    speechText:
      'Task 4: Ping Sweep. Scan the candidate IP addresses 190.2.131.205 and 19.2.11.5 and check which host is available.',
    inputLabel: 'Reachable IP address',
    inputHint: 'Use the ping command to check host availability.',
    inputPlaceholder: 'e.g., 190.2.131.205',
    requireExact: false,
    prevUrl: '/quest/3',
    nextUrl: '/quest/5',
    hasTerminal: false,
    hint: {
      category: 'ICMP Reachability · Ping',
      steps: [
        'Test each candidate IP address with a bounded count (-c 4 on Linux or -n 4 on Windows).',
        'Check round-trip time and packet loss to determine which host replies to ICMP Echo Requests.',
      ],
      command: 'ping -n 4 190.2.131.205',
      quickNote:
        'Some hardened hosts drop ICMP packets silently—if ping times out, confirm with a TCP port probe in Task 5.',
    },
  },
  {
    num: 5,
    phase: 'Scanning',
    title: 'Port Scanning',
    tool: 'Nmap',
    manualSectionId: 'port-scanning',
    briefing:
      'Once the live host is confirmed, run a port scan to identify open ports and exposed network services.',
    objective: 'Identify the open port / service on the live target (clue: sun)',
    speechText:
      'Task 5: Port Scanning. Perform port scanning on the live IP address to see which port is open.',
    inputLabel: 'Open port or service',
    inputHint: 'Enter the discovered port number or service banner.',
    inputPlaceholder: 'Enter open port or service',
    requireExact: false,
    prevUrl: '/quest/4',
    nextUrl: '/Chapter2ends/index.html',
    hasTerminal: false,
    hint: {
      category: 'Service Discovery · Nmap',
      steps: [
        'Run a TCP connect scan (-sT) across ports (-p-) skipping ping discovery (-Pn) if ICMP is filtered.',
        'Inspect which ports return SYN/ACK and map the listening service.',
      ],
      command: 'nmap -sT -p- -Pn 192.168.18.1-254',
      quickNote:
        'Port scanning maps exposed services (TCP/UDP 0–65535) so defenders know which attack surface needs hardening.',
    },
  },
  {
    num: 6,
    phase: 'Credential Audit',
    title: 'Password Scanning',
    tool: 'John the Ripper',
    manualSectionId: 'john',
    briefing:
      'After recovering the target system’s hash file, audit and decrypt the password hash to recover the plaintext credential.',
    intelLabel: 'Captured Password Hash (SHA-512)',
    intelBlock:
      '2b11185c557143e2755576ed1aee9a0afe04c8ec4d42b50763f7ba2c761f90a838cf1328a3529f08b84d80453215b154e81b571677afe18e82a9afe39b8246a0',
    objective: 'Audit the 128-hex-character SHA-512 hash using John the Ripper (Ask John)',
    speechText:
      'Task 6: Password Scanning. Decrypt the captured SHA-512 password hash file using John the Ripper to recover the plaintext password.',
    inputLabel: 'Recovered plaintext password',
    inputHint: 'Enter the cracked credential output from John the Ripper.',
    inputPlaceholder: 'Enter recovered password',
    requireExact: false,
    prevUrl: '/quest/5',
    nextUrl: '/quest/7',
    hasTerminal: false,
    hint: {
      category: 'Hash Auditing · John the Ripper',
      steps: [
        'Save the 128-character SHA-512 hash string into a temporary file (e.g., /tmp/hash.txt).',
        'Invoke John the Ripper specifying --format=raw-sha512 and a wordlist if needed.',
      ],
      command: 'john --format=raw-sha512 /tmp/hash.txt',
      quickNote:
        'Unsalted raw SHA-512 digests are fast to test against dictionaries—modern apps should always use bcrypt or Argon2id.',
    },
  },
  {
    num: 7,
    phase: 'Credential Audit',
    title: 'Medusa',
    tool: 'Medusa',
    manualSectionId: 'medusa',
    briefing:
      'John helped identify the target account username. With the IP address, username, and uploaded password list, authenticate to the account to extract the Military Tag ID.',
    objective: 'Recover the Military Tag ID using Medusa credential auditing',
    speechText:
      'Task 7: Medusa. Use the discovered IP address, username, and password list to log in and retrieve the Military Tag ID.',
    inputLabel: 'Military Tag ID',
    inputHint: 'Enter the Military Tag ID retrieved from the target account.',
    inputPlaceholder: 'Enter Military Tag ID',
    requireExact: false,
    prevUrl: '/quest/6',
    nextUrl: '/quest/8',
    hasTerminal: false,
    hint: {
      category: 'Credential Auditing · Medusa',
      steps: [
        'Supply target host (-h), discovered username (-u), password list (-P), and module (-M ssh).',
        'Check valid login output and retrieve the stored Military Tag ID.',
      ],
      command: 'medusa -h <target-ip> -u <username> -P /tmp/passwords.txt -M ssh -n 22',
      quickNote:
        'Parallel login testing highlights why accounts need strong passphrases, MFA, and rate-limiting / lockouts.',
    },
  },
  {
    num: 8,
    phase: 'Post-Exploitation',
    title: 'Time to Mess with the Hacker',
    tool: 'Medusa · Reset',
    manualSectionId: 'medusa',
    briefing:
      'Complete the final counter-intrusion step: execute password resetting using Medusa and lock down the compromised account.',
    objective: 'Complete the password reset sequence (Out of the box)',
    speechText:
      'Task 8: Time to mess with the hacker. Execute the password reset procedure using Medusa.',
    inputLabel: 'Verification output',
    inputHint: 'Enter your final verification string or reset confirmation.',
    inputPlaceholder: 'Enter verification output',
    requireExact: false,
    prevUrl: '/quest/7',
    nextUrl: '/Chapter3ends/index.html',
    hasTerminal: false,
    hint: {
      category: 'Counter-Intrusion · Access Hardening',
      steps: [
        'Verify the target login surface and confirm credential validation runs server-side rather than in client HTML.',
        'Rotate compromised credentials and record the confirmation output.',
      ],
      quickNote:
        'Client-side validation is strictly for UX—authentication and password resets must always be enforced on the server.',
    },
  },
];

export function getQuestByNumber(num: number): QuestDefinition | undefined {
  return QUESTS.find((q) => q.num === num);
}

export function evaluateQuestSubmission(
  quest: QuestDefinition,
  rawAnswer: string,
  withinWindow: boolean,
): { accepted: boolean; scoreDelta: number; message: string } {
  const trimmed = rawAnswer.trim();
  if (!trimmed) {
    return {
      accepted: false,
      scoreDelta: 0,
      message: quest.choices
        ? 'Select an answer option before submitting.'
        : 'Enter your mission finding before submitting.',
    };
  }

  if (quest.requireExact && quest.expectedAnswer && trimmed !== quest.expectedAnswer) {
    return {
      accepted: false,
      scoreDelta: 0,
      message: quest.choices
        ? 'That option does not match passive GHDB directory dorking. Open Mission Hints on the right if needed.'
        : 'That finding does not match the target intel. Check Mission Hints and retry.',
    };
  }

  const scoreDelta = withinWindow ? 10 : 5;
  return {
    accepted: true,
    scoreDelta,
    message: `Accepted (+${scoreDelta} pts). Advancing to next mission stage...`,
  };
}
