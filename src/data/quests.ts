export interface QuestDefinition {
  num: number;
  phase: string;
  title: string;
  tool: string;
  briefing: string;
  targetSite?: string;
  intelLabel?: string;
  intelBlock?: string;
  objective: string;
  hintUrl: string;
  speechText: string;
  inputLabel: string;
  inputHint: string;
  inputPlaceholder: string;
  expectedAnswer?: string;
  requireExact: boolean;
  prevUrl: string;
  nextUrl: string;
  hasTerminal: boolean;
}

export const QUESTS: readonly QuestDefinition[] = [
  {
    num: 1,
    phase: 'Reconnaissance',
    title: 'Search Engines',
    tool: 'GHDB',
    briefing:
      'We received an anonymous tip. As recruits, inspect the target site using search engine dorks to locate Mitch Lippmann’s booking confirmation number.',
    targetSite: 'boliviatravelsite.com',
    objective: 'Find the confirmation number of Mitch Lippmann',
    hintUrl: '/Hints/assets/T1.html',
    speechText:
      'Task 1: Search engines. We received an anonymous tip. Dig into boliviatravelsite.com and find the confirmation number of Mitch Lippmann.',
    inputLabel: 'Confirmation Number',
    inputHint: 'Include any leading # prefix from the discovered record.',
    inputPlaceholder: 'e.g., #2AW...',
    expectedAnswer: '#2AW87676CV7348127',
    requireExact: true,
    prevUrl: '/dashboard',
    nextUrl: '/quest/2',
    hasTerminal: false,
  },
  {
    num: 2,
    phase: 'Reconnaissance',
    title: 'Mirroring and Downloading',
    tool: 'httrack',
    briefing:
      'Evaluate your reconnaissance workflow by mirroring and downloading a target site offline using httrack or an equivalent website copier in the terminal below.',
    objective: 'Run httrack or a site copier via the PTY shell and record your finding',
    hintUrl: '/Hints/assets/T2.html',
    speechText:
      'Task 2: Mirroring and downloading. Mirror and download your target site using httrack in the integrated terminal.',
    inputLabel: 'Mirrored target or finding',
    inputHint: 'Record the mirrored domain or local output directory path.',
    inputPlaceholder: 'Enter mirrored site or finding',
    requireExact: false,
    prevUrl: '/quest/1',
    nextUrl: '/quest/3',
    hasTerminal: true,
  },
  {
    num: 3,
    phase: 'Reconnaissance',
    title: 'Getting Emails',
    tool: 'theHarvester',
    briefing:
      'Use theHarvester OSINT tool to enumerate public email addresses associated with the target domain.',
    targetSite: 'www.amazon.ae',
    objective: 'Discover email addresses matching ******@amazon.com',
    hintUrl: '/Hints/assets/T3.html',
    speechText:
      'Task 3: Getting emails. Use the Harvester tool to find local email addresses from www.amazon.ae.',
    inputLabel: 'Discovered email address',
    inputHint: 'Enter an enumerated address from the target domain.',
    inputPlaceholder: 'e.g., contact@amazon.com',
    requireExact: false,
    prevUrl: '/quest/2',
    nextUrl: '/Chapter2/index.html',
    hasTerminal: false,
  },
  {
    num: 4,
    phase: 'Scanning',
    title: 'Ping Sweep',
    tool: 'ICMP Ping',
    briefing:
      'Following the recent intrusion, higher authorities assigned backup systems since existing hosts may be compromised. Sweep the candidate IP addresses to verify which host responds.',
    intelLabel: 'Candidate IP Addresses',
    intelBlock: '190.2.131.205\n19.2.11.5',
    objective: 'Scan both IP addresses and identify the reachable system',
    hintUrl: '/Hints/assets/T4.html',
    speechText:
      'Task 4: Ping Sweep. Scan the candidate IP addresses 190.2.131.205 and 19.2.11.5 and check which host is available.',
    inputLabel: 'Reachable IP address',
    inputHint: 'Use the ping command to check host availability.',
    inputPlaceholder: 'e.g., 190.2.131.205',
    requireExact: false,
    prevUrl: '/quest/3',
    nextUrl: '/quest/5',
    hasTerminal: false,
  },
  {
    num: 5,
    phase: 'Scanning',
    title: 'Port Scanning',
    tool: 'Nmap',
    briefing:
      'Once the live host is confirmed, run a port scan to identify open ports and exposed network services.',
    objective: 'Identify the open port / service on the live target (clue: sun)',
    hintUrl: '/Hints/assets/T5.html',
    speechText:
      'Task 5: Port Scanning. Perform port scanning on the live IP address to see which port is open.',
    inputLabel: 'Open port or service',
    inputHint: 'Enter the discovered port number or service banner.',
    inputPlaceholder: 'Enter open port or service',
    requireExact: false,
    prevUrl: '/quest/4',
    nextUrl: '/Chapter2ends/index.html',
    hasTerminal: false,
  },
  {
    num: 6,
    phase: 'Credential Audit',
    title: 'Password Scanning',
    tool: 'John the Ripper',
    briefing:
      'After recovering the target system’s hash file, audit and decrypt the password hash to recover the plaintext credential.',
    intelLabel: 'Captured Password Hash',
    intelBlock:
      '2b11185c557143e2755576ed1aee9a0afe04c8ec4d42b50763f7ba2c761f90a838cf1328a3529f08b84d80453215b154e81b571677afe18e82a9afe39b8246a0',
    objective: 'Crack the hash using John the Ripper (Ask John)',
    hintUrl: '/Hints/assets/T6.html',
    speechText:
      'Task 6: Password Scanning. Decrypt the captured password hash file using John the Ripper to recover the plaintext password.',
    inputLabel: 'Recovered plaintext password',
    inputHint: 'Enter the cracked credential output from John the Ripper.',
    inputPlaceholder: 'Enter recovered password',
    requireExact: false,
    prevUrl: '/quest/5',
    nextUrl: '/quest/7',
    hasTerminal: false,
  },
  {
    num: 7,
    phase: 'Credential Audit',
    title: 'Medusa',
    tool: 'Medusa',
    briefing:
      'John helped identify the target account username. With the IP address, username, and uploaded password list, authenticate to the account to extract the Military Tag ID.',
    objective: 'Recover the Military Tag ID using Medusa credential auditing',
    hintUrl: '/Hints/assets/T7.html',
    speechText:
      'Task 7: Medusa. Use the discovered IP address, username, and password list to log in and retrieve the Military Tag ID.',
    inputLabel: 'Military Tag ID',
    inputHint: 'Enter the Military Tag ID retrieved from the target account.',
    inputPlaceholder: 'Enter Military Tag ID',
    requireExact: false,
    prevUrl: '/quest/6',
    nextUrl: '/quest/8',
    hasTerminal: false,
  },
  {
    num: 8,
    phase: 'Post-Exploitation',
    title: 'Time to Mess with the Hacker',
    tool: 'Medusa · Reset',
    briefing:
      'Complete the final counter-intrusion step: execute password resetting using Medusa and lock down the compromised account.',
    objective: 'Complete the password reset sequence (Out of the box)',
    hintUrl: '/Hints/assets/T8.html',
    speechText:
      'Task 8: Time to mess with the hacker. Execute the password reset procedure using Medusa.',
    inputLabel: 'Verification output',
    inputHint: 'Enter your final verification string or reset confirmation.',
    inputPlaceholder: 'Enter verification output',
    requireExact: false,
    prevUrl: '/quest/7',
    nextUrl: '/Chapter3ends/index.html',
    hasTerminal: false,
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
      message: 'Enter your mission finding before submitting.',
    };
  }

  if (quest.requireExact && quest.expectedAnswer && trimmed !== quest.expectedAnswer) {
    return {
      accepted: false,
      scoreDelta: 0,
      message: 'That confirmation token does not match the target intel. Check your dork query and retry.',
    };
  }

  const scoreDelta = withinWindow ? 10 : 5;
  return {
    accepted: true,
    scoreDelta,
    message: `Accepted (+${scoreDelta} pts). Advancing to next mission stage...`,
  };
}
