export interface ManualSection {
  id: string;
  part: string;
  title: string;
  summary: string;
  body: string;
  command?: string;
  questNum?: number;
  questLabel?: string;
}

export const MANUAL_SECTIONS: readonly ManualSection[] = [
  {
    id: 'setup',
    part: 'Part I',
    title: 'Getting Started & Cleanup',
    summary: 'Network interface verification and safe lab shutdown discipline.',
    body: 'Every quest requiring terminal interaction expects you to verify your network interface (eth0) before scanning. When finishing a machine lab, shut down cleanly using poweroff so no background scan or transfer remains active.',
    command: 'poweroff',
  },
  {
    id: 'google-dorks',
    part: 'Part II',
    title: 'Google Directives: Practicing Google-Fu',
    summary: 'Passive reconnaissance using search engine operators and GHDB templates.',
    body: 'Google directives extract targeted results from public search indexes without sending packets to the target server. Each directive requires a directive name, a colon (:), and a search term—for example intitle:"Index of" combined with site:<domain>.',
    command: 'intitle:"Index of" site:archive.terra01.local "bookings"',
    questNum: 1,
    questLabel: 'Quest 1 · Search Engines',
  },
  {
    id: 'httrack',
    part: 'Part III',
    title: 'Offline Mirroring with httrack',
    summary: 'Duplicating static sites locally to inspect HTML and client logic passively.',
    body: 'Website copiers like httrack download a target website structure to local storage. Inspecting mirrored pages locally lets you review comments, links, and routes without repeatedly probing the live server.',
    command: 'httrack https://example.com -O ./mirror-output',
    questNum: 2,
    questLabel: 'Quest 2 · Mirroring',
  },
  {
    id: 'harvester',
    part: 'Part IV',
    title: 'theHarvester: Discovering E-Mail Addresses',
    summary: 'OSINT enumeration of public emails, hosts, and subdomains.',
    body: 'Written by Christian Martorella, theHarvester catalogues public email addresses, subdomains, and hosts tied to a target domain across public search engines and directories. On Kali Linux, invoke theharvester from /usr/bin/.',
    command: 'theHarvester -d www.amazon.ae -l 10 -b duckduckgo',
    questNum: 3,
    questLabel: 'Quest 3 · Getting Emails',
  },
  {
    id: 'ping-sweep',
    part: 'Part V',
    title: 'Pings and Ping Sweeps',
    summary: 'ICMP Echo Request / Echo Reply reachability and latency diagnostics.',
    body: 'A ping sends an Internet Control Message Protocol (ICMP) Echo Request packet to a host interface. If the host is online and permits ICMP replies, it returns an Echo Reply showing round-trip latency and packet loss.',
    command: 'ping -n 4 190.2.131.205',
    questNum: 4,
    questLabel: 'Quest 4 · Ping Sweep',
  },
  {
    id: 'port-scanning',
    part: 'Part VI',
    title: 'Port Scanning & Nmap',
    summary: 'TCP/UDP port enumeration and the TCP three-way handshake.',
    body: 'Every host exposes 65,536 TCP/UDP ports (0–65535). Nmap identifies open ports and listening services by observing the TCP three-way handshake (SYN -> SYN/ACK -> ACK), revealing what services are exposed.',
    command: 'nmap -sT -p- -Pn 192.168.18.1-254',
    questNum: 5,
    questLabel: 'Quest 5 · Port Scanning',
  },
  {
    id: 'wireshark',
    part: 'Part VII',
    title: 'Wireshark Packet Analysis',
    summary: 'Inspecting captured frames, protocols, and TCP streams.',
    body: 'Wireshark captures and decodes live network frames across authorized interfaces. Use the Packet List columns (No., Time, Source, Destination, Protocol, Length, Info) to filter conversations and trace payload traffic.',
  },
  {
    id: 'john',
    part: 'Part VIII',
    title: 'John the Ripper',
    summary: 'Password hash auditing against wordlists and common cipher formats.',
    body: 'John the Ripper is an open-source password auditing tool supporting Unix crypt hashes, SHA-512 digests, SSH keys, and archive encryption to test credential strength during authorized engagements.',
    command: 'john --format=raw-sha512 /tmp/hash.txt',
    questNum: 6,
    questLabel: 'Quest 6 · Password Scanning',
  },
  {
    id: 'medusa',
    part: 'Part IX',
    title: 'Medusa',
    summary: 'Parallel credential auditing across SSH, HTTP, FTP, and SMB.',
    body: 'Medusa is a fast, modular parallel login auditor supporting over 21 protocol modules (SSHv2, FTP, HTTP, SMB, MySQL). Always pair credential testing with strong passphrases, MFA, and account lockouts.',
    command: 'medusa -h 10.0.2.15 -u username -P /path/to/Password_List.txt -M ssh -n 22',
    questNum: 7,
    questLabel: 'Quest 7 · Medusa',
  },
  {
    id: 'netcat',
    part: 'Part X',
    title: 'Netcat / Ncat',
    summary: 'Reading and writing raw TCP/UDP streams from the command line.',
    body: 'Ncat operates in connect mode (ncat host port) to initiate outbound connections or listen mode (ncat -l host port) to accept inbound connections for diagnostics and banner grabbing.',
    command: 'ncat -l 4444',
    questNum: 8,
    questLabel: 'Quest 8 · Counter-Intrusion',
  },
];

export function getManualSection(id: string): ManualSection | undefined {
  return MANUAL_SECTIONS.find((s) => s.id === id);
}
