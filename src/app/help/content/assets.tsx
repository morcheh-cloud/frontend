import {
  C,
  Example,
  type GuideSection,
  List,
  P,
  Recommended,
  See,
  Steps,
  Table,
  Tip,
  UI,
  Warn,
} from "../components/prose"

export const assets: GuideSection[] = [
  {
    id: "what",
    title: "What it does",
    body: (
      <>
        <P>
          <UI>Assets</UI> is one inventory of everything the organisation owns
          or pays for, with who answers for each thing, how much it matters,
          what it costs and when it expires. It follows the asset-inventory
          parts of ISO 27001 (A.5.9–5.12), CIS Controls 1 and 2 and ITIL's
          configuration management, kept light.
        </P>
        <List>
          <li>
            <UI>Managed by Morche</UI>: every server, Proxmox cluster or vCenter
            and each of their virtual machines, cloud account, database,
            storage, compose project, installed application, web service, DNS
            server, reverse proxy and site shows up by itself and stays in step.
            You only add the owner, criticality and so on.
          </li>
          <li>
            <UI>Entered by hand</UI>: hardware (laptops, rack servers, switches,
            phones…), licences, subscriptions, contracts, domains, certificates,
            VMs and cloud resources Morche doesn't manage, anything else.
          </li>
        </List>
        <P>
          The section has six pages: <UI>Inventory</UI>, <UI>Coverage</UI>{" "}
          (what's missing), <UI>Discovery</UI> (what isn't listed yet),{" "}
          <UI>Map</UI> (what depends on what), <UI>Owners</UI> and{" "}
          <UI>Settings</UI>.
        </P>
      </>
    ),
  },
  {
    id: "add",
    title: "Adding an asset",
    body: (
      <>
        <Steps>
          {[
            <>
              Open <UI>Assets</UI> and press <UI>Add asset</UI> (phone:{" "}
              <UI>+</UI>), then pick the kind.
            </>,
            <>
              Give it a name. The form asks only what that kind needs: a serial
              number and warranty for hardware, seats and a key for a licence,
              the registrar and expiry for a domain.
            </>,
            <>
              Set the <UI>Owner</UI> (a person or a group) and, if useful, a{" "}
              <UI>Deputy</UI> and who it's <UI>Assigned to</UI>.
            </>,
            <>
              Press <UI>Add asset</UI>. You land on its page.
            </>,
          ]}
        </Steps>
        <Tip>
          Don't add servers, databases and the like by hand: add them in their
          own section and the asset appears within seconds. Their name and kind
          come from Morche; everything else on the asset is yours to fill in.
        </Tip>
      </>
    ),
  },
  {
    id: "import",
    title: "Importing from a spreadsheet",
    body: (
      <>
        <P>
          Save the sheet as CSV, then <UI>Inventory</UI> › <UI>⋯</UI> ›{" "}
          <UI>Import from CSV</UI>. Drop the file or paste the rows. The first
          row names the columns; each row is checked before anything is added,
          and rows with problems can be left out.
        </P>
        <Example title="A minimal sheet">
          <P>
            name, kind, category, owner, vendor, serial_number, warranty_until
            <br />
            Sara's laptop, hardware, Laptop, sara, Lenovo, PF3XK2, 2028-02-10
          </P>
        </Example>
        <P>
          <UI>owner</UI> takes a username, a person's name or a group name.
          Dates are written 2027-03-31; tags are separated by “;”. Export works
          the other way: <UI>⋯</UI> › <UI>Export as CSV</UI> (what the filters
          show, or what you ticked).
        </P>
      </>
    ),
  },
  {
    id: "owners",
    title: "Owners, deputies and owner rules",
    body: (
      <>
        <P>
          The owner is who answers for the asset: they get its reminders, they
          confirm its reviews.{" "}
          <strong>Owning grants no access in Morche</strong>: what someone may
          do still comes from their access level.
        </P>
        <P>
          Setting owners one by one gets old fast. <UI>Owners</UI> › Owner rules
          give an owner to every asset that has none of its own: match by kind,
          tag (a server's own tags count, and so does a VM's vSphere folder or
          Proxmox pool), environment or name (<UI>db-*</UI>). The first rule
          that matches wins; each rule shows how many assets it takes, and the
          page says how many still end up with nobody.
        </P>
        <Example title="Common rules">
          <List>
            <li>Kinds: Databases → owner: the DBA group.</li>
            <li>Tag payments → owner: the payments team, deputy: its lead.</li>
            <li>Kinds: Hardware → owner: IT support.</li>
            <li>
              Kinds: Managed VMs, tag DevOps (the vSphere folder) → owner: the
              DevOps team.
            </li>
          </List>
        </Example>
        <P>
          To give many assets one owner by hand: filter or search the Inventory
          (a VM's folder, host, OS and addresses are searchable),{" "}
          <UI>Select these N</UI>, then <UI>Set owner…</UI>. On a phone, tap the
          select button beside Filters, then <UI>All</UI> and <UI>Owner</UI>. An
          owner set this way wins over the rules; set <UI>Nobody</UI> to hand
          the assets back to the rules.
        </P>
        <P>
          When an owner's account is blocked, their assets show{" "}
          <UI>Owner left</UI> on <UI>Coverage</UI>: give them to someone else in
          one go with <UI>Give them an owner</UI>.
        </P>
      </>
    ),
  },
  {
    id: "classification",
    title: "Environment, criticality and data",
    body: (
      <>
        <Table
          head={["Field", "Meaning"]}
          rows={[
            [
              <UI key="e">Environment</UI>,
              "Production, staging, development or test.",
            ],
            [
              <UI key="c">Criticality</UI>,
              "Tier 1 (the business stops without it) to tier 4 (nice to have).",
            ],
            [
              <UI key="d">Data it holds</UI>,
              "Public, internal, confidential or restricted (personal, financial, secret).",
            ],
            [
              <UI key="l">Lifecycle</UI>,
              "Planned, active, in maintenance, being phased out, retired. Retired assets drop out of totals and checks but keep their record.",
            ],
          ]}
        />
        <Recommended
          rows={[
            {
              setting: "Criticality",
              value: "Set it on everything in production",
              why: "Coverage counts it, and it tells the on-call person what to fix first.",
            },
            {
              setting: "Retire, don't delete",
              value: "Lifecycle › Retired",
              why: "The history stays for audits; deleting removes it.",
            },
          ]}
        />
      </>
    ),
  },
  {
    id: "notes",
    title: "Notes",
    body: (
      <>
        <P>
          Each asset has a <UI>Notes</UI> tab: what the next person should know,
          who to call, how it's set up, what went wrong last time. Notes are
          written in Markdown (lists, <UI>code</UI>, links, tables), each shows
          who wrote and last changed it, and pinned ones show on the asset's{" "}
          <UI>Overview</UI>.
        </P>
        <Steps>
          {[
            <>
              Open the asset, then the <UI>Notes</UI> tab.
            </>,
            <>
              Click the box and write. Add a title if you like; <UI>Preview</UI>{" "}
              shows how it looks.
            </>,
            <>
              Press <UI>Add note</UI> (or Ctrl+Enter). Edit, pin or delete a
              note from its <UI>⋯</UI> menu.
            </>,
          ]}
        </Steps>
        <P>
          Everyone who sees the asset reads its notes. Operators on the
          workspace and the asset's owner, deputy or owning group write them.
          Adding or deleting a note shows in the asset's history.
        </P>
      </>
    ),
  },
  {
    id: "dates",
    title: "Dates, reminders and reviews",
    body: (
      <>
        <P>
          Expiry (licences, domains, contracts, subscriptions), warranty and
          certificate dates (a site's certificate comes from its uptime monitor)
          send reminders before they pass: by default 30, 7 and 1 days before,
          and once more when a date has passed. Change the days and channels in{" "}
          <UI>Settings</UI>; an asset can add channels of its own.
        </P>
        <P>
          <UI>Ask the owner to confirm it</UI> every month, quarter, half year
          or year: when it's due, a reminder goes out and the asset shows{" "}
          <UI>Review overdue</UI> until its owner, deputy, a member of the
          owning group or an Operator presses <UI>Confirm</UI>. This is the
          periodic review auditors ask for (ISO 27001, SOC 2).
        </P>
        <See guide="alerts" section="add">
          Alert channels
        </See>
      </>
    ),
  },
  {
    id: "coverage",
    title: "Coverage: what needs a look",
    body: (
      <>
        <P>
          <UI>Coverage</UI> scores the inventory and lists every problem with
          the assets it affects:
        </P>
        <List>
          <li>No owner, owner left, review overdue.</li>
          <li>
            Expired or expiring in 30 days; licences with more seats in use than
            bought.
          </li>
          <li>
            Servers whose operating system no longer (or soon won't) get
            security updates.
          </li>
          <li>
            Databases with no active backup plan; websites and web services no
            uptime monitor checks.
          </li>
          <li>
            Things Morche reports down, and linked assets whose source was
            removed.
          </li>
        </List>
        <P>
          Each card links to the inventory filtered to that problem. The{" "}
          <UI>Coming up</UI> column lists every date in the next 60 days.
        </P>
      </>
    ),
  },
  {
    id: "discovery",
    title: "Discovery: finding what isn't listed",
    body: (
      <>
        <P>
          Discovery reads only what Morche already reaches, with no network
          scans: the open ports of each online server, Proxmox clusters, cloud
          accounts and DNS servers. It finds:
        </P>
        <List>
          <li>
            Databases listening on a server (or in a container) that nobody
            added to Databases.
          </li>
          <li>
            Virtual machines and cloud servers that aren't panel servers (the
            machines are in the inventory already: this offers to add them as
            servers).
          </li>
          <li>Primary DNS zones not listed as domain assets.</li>
        </List>
        <P>For each finding you choose:</P>
        <Table
          head={["Action", "What happens"]}
          rows={[
            [
              <UI key="m">Add to Databases / Add as a server</UI>,
              "Opens that section's add form, filled in. Once added, Morche manages it, the asset appears by itself and the finding moves to Done on the next look.",
            ],
            [
              <UI key="t">Just list it</UI>,
              "Adds an asset entered by hand (an unmanaged database, a machine, a domain) without managing it.",
            ],
            [<UI key="i">Ignore</UI>, "Hides it; Bring back undoes that."],
          ]}
        />
        <P>
          It runs on a schedule (every day by default, <UI>Settings</UI>) and
          with <UI>Look now</UI> (Engineer). A database open to the internet is
          marked so. The list shows <UI>To review</UI>, <UI>Changed</UI>,{" "}
          <UI>Ignored</UI> and <UI>Done</UI>; search, filter by kind or source,
          and click a finding for its details: what was read, the other sources
          that see it, and every change.
        </P>
        <P>
          To handle many at once, tick findings (a group's box ticks the whole
          group; on phones, the tick button in the app bar starts selecting),
          then <UI>List</UI>, <UI>Ignore</UI>, <UI>Bring back</UI>,{" "}
          <UI>Seen</UI> or <UI>Make a rule</UI> from the bar at the bottom.
        </P>
        <Warn>
          Reading open ports names every process only when Morche's login can
          use sudo without a password; otherwise some databases may be missed.
        </Warn>
      </>
    ),
  },
  {
    id: "discovery-merge",
    title: "The same machine seen twice",
    body: (
      <>
        <P>
          A VM on vSphere or Proxmox that is also rented from a cloud provider
          would show up twice. Discovery folds them into one finding when they
          share a public address, or a private address and the same name
          (private ranges repeat across networks, so the address alone isn't
          enough). The finding is tagged <UI>2 sources</UI> and its details list{" "}
          <UI>Also seen as</UI>: you decide once, for both.
        </P>
        <Tip>
          An earlier decision wins: if one of the two was already ignored or
          listed, the merged finding keeps that.
        </Tip>
      </>
    ),
  },
  {
    id: "discovery-changes",
    title: "What changed since it was found",
    body: (
      <>
        <P>
          Each look compares what it reads with what it saw before and keeps the
          differences (the last 20): a VM's addresses, host, CPUs, memory, disk
          or operating system; a cloud server's plan or region; a database's
          exposure, service or container; a domain's DNS server. A finding that
          disappears and comes back is a change too. Power state isn't: machines
          start and stop all day.
        </P>
        <P>
          Changed findings carry a <UI>Changed</UI> tag and gather under the{" "}
          <UI>Changed</UI> tab, whatever their state, until someone presses{" "}
          <UI>Mark as seen</UI> (Operator). When the finding was listed as an
          asset, the change is also written to that asset's history.
        </P>
        <Example title="A database starts listening everywhere">
          A database that was open only to its own machine starts listening on
          every address: the finding shows <C>Exposure: local → public</C>, even
          if you had ignored it.
        </Example>
      </>
    ),
  },
  {
    id: "discovery-rules",
    title: "Discovery rules",
    body: (
      <>
        <P>
          Rules give the same answer for you every time. On{" "}
          <UI>Discovery › Rules</UI>, each rule says what it matches (kinds, the
          source that found it, the servers, how a database is reachable, a name
          pattern with <C>*</C> and <C>?</C>) and what to do: ignore it, or list
          it as an asset (with an owner and environment, or as the owner rules
          say). The first enabled rule that matches a new finding handles it,
          after every look.
        </P>
        <Steps>
          <li>
            On a finding, open <UI>⋯</UI> and pick <UI>Ignore ones like it…</UI>{" "}
            (or tick several of one kind and press <UI>Make a rule</UI>): the
            rule starts filled in.
          </li>
          <li>Narrow or widen it; each card says how many it takes now.</li>
          <li>
            Save. Leave <UI>Also handle the N waiting now</UI> ticked to apply
            it to what's already waiting.
          </li>
        </Steps>
        <Recommended
          rows={[
            {
              setting: "Local databases on staging",
              value: "Ignore · Databases · This machine only · staging*",
              why: "Nobody reaches them from outside, and they come and go.",
            },
            {
              setting: "Every domain",
              value: "List it · Domains · DNS zones · owner: web team",
              why: "Domains expire and cost money: they belong in the inventory.",
            },
            {
              setting: "Order",
              value: "Narrow rules above broad ones",
              why: "The first match wins.",
            },
          ]}
        />
        <P>
          A handled finding says which rule took it; a rule's card counts how
          many it has handled. Machines on a VM platform can't be listed by a
          rule (they're in the inventory already), only ignored. Rules need
          Engineer.
        </P>
      </>
    ),
  },
  {
    id: "network-discovery",
    title: "Network discovery: every device on the network",
    body: (
      <>
        <P>
          The <UI>The network</UI> source finds the devices of your own
          networks: switches, routers, access points, firewalls, printers,
          cameras, IP phones, UPSes, NAS boxes, computers and phones. Set it up
          on <UI>Discovery › Network</UI>. It reads, from the gentlest to the
          deepest:
        </P>
        <Table
          head={["Source", "What it gives"]}
          rows={[
            [
              "Neighbour tables and DHCP leases",
              "Every online server's ARP table and its dnsmasq/ISC/Kea leases: addresses, MACs and host names, without sending a packet. Always on; only private addresses count (a cloud server's neighbours are its provider's).",
            ],
            [
              "A range you scan",
              "nmap, run on a server inside the network: which hosts are up (with root, by ARP, which also gives MACs), then their open ports, web page title and certificate, and mDNS/UPnP announcements (names and models).",
            ],
            [
              "SNMP",
              "Model, serial number, firmware, location, LLDP/CDP neighbours, the switches' MAC tables (which port each device is on) and the routers' ARP tables (devices on other subnets).",
            ],
            [
              "MikroTik and UniFi",
              "Read over their API: DHCP leases, ARP and MAC tables, Wi-Fi clients and neighbours (MikroTik); devices, uplinks and every client with its switch port or access point (UniFi).",
            ],
          ]}
        />
        <P>
          Devices are kept by MAC address, so one seen by several sources is one
          finding, and each one is named and typed: the type comes from SNMP,
          open ports, announcements, the maker of its MAC or the gateway it is,
          and its details say why. Morche's own servers among them are marked
          done at once; the rest wait in <UI>To review</UI>, grouped by type,
          where rules, changes and <UI>Just list it</UI> (as a hardware asset
          with maker, model, serial and port) work as for every finding.{" "}
          <UI>Watch it with a monitor</UI> in a device's menu starts a ping
          monitor for it.
        </P>
        <See guide="network-map" section="physical">
          The physical map
        </See>
      </>
    ),
  },
  {
    id: "network-ranges",
    title: "Scanning a range",
    body: (
      <>
        <Steps>
          <li>
            On <UI>Discovery › Network</UI>, press <UI>Add a range</UI> and pick
            the server that scans: one inside the network, or one that routes to
            it (Engineer on it).
          </li>
          <li>
            Its tools and access show at once. Missing nmap or net-snmp?{" "}
            <UI>Install them</UI> (root or sudo needed; a background job). Its
            own networks are offered as ranges: click one.
          </li>
          <li>
            Choose the pace and what to read (open ports, announcements, SNMP),
            then save. <UI>Scan now</UI> reads only this source.
          </li>
        </Steps>
        <Recommended
          rows={[
            {
              setting: "Pace",
              value: "Gentle",
              why: "At most 40 packets a second: intrusion detection and busy links won't notice. Normal is for a quick first look.",
            },
            {
              setting: "Range size",
              value: "/24 per office or VLAN",
              why: "A /16 is allowed but takes long at Gentle; split it into the subnets in use.",
            },
            {
              setting: "Scanner",
              value: "A server with sudo",
              why: "Without root nmap can't read MACs off its own subnet nor hear announcements.",
            },
            {
              setting: "How often",
              value: "Every day (Sources › The network)",
              why: "Devices change slowly; Look now when you need it sooner.",
            },
          ]}
        />
        <Warn>
          Scanning sends traffic to every address in the range. Tell your
          network team first, scan only networks you own, and expect an IDS or a
          strict firewall to flag a Normal scan.
        </Warn>
      </>
    ),
  },
  {
    id: "network-snmp",
    title: "SNMP logins",
    body: (
      <>
        <P>
          Add a read-only community (v2c) or v3 user under <UI>SNMP logins</UI>.
          Logins are tried in order on every host that is up until one answers;
          each shows how many answered last time. v3 passwords are at least 8
          characters, and encryption needs authentication too.
        </P>
        <P>
          Secrets are sealed in Morche and handed to the scanning server on
          stdin, so they never appear on a command line or in the audit log;
          blank keeps a saved one. Needs Owner.
        </P>
        <Tip>
          Many switches and printers answer <C>public</C> out of the box. Add it
          last, after your real communities, and change it on the devices that
          answer it.
        </Tip>
      </>
    ),
  },
  {
    id: "network-controllers",
    title: "MikroTik and UniFi",
    body: (
      <>
        <Table
          head={["Kind", "Set it up"]}
          rows={[
            [
              "MikroTik",
              "RouterOS 7: turn on the www-ssl (or www) service and make a user in the read group. Address like https://192.168.88.1.",
            ],
            [
              "UniFi",
              "A local read-only admin on the UniFi Network app. UniFi OS consoles (UDM, Cloud Key Gen2+) and the classic controller (port 8443) both work; Site is empty for default.",
            ],
          ]}
        />
        <P>
          <UI>Reach it from</UI> a server in the same network when Morche can't
          get there itself; from Morche, a private address needs a system
          admin's <UI>Allow a private address</UI>. Routers mostly have
          self-signed certificates, so <UI>Check its certificate</UI> is off by
          default. <UI>Test</UI> tries the login without saving.
        </P>
      </>
    ),
  },
  {
    id: "network-alerts",
    title: "Alerts for new devices",
    body: (
      <>
        <P>
          When a device shows up on the network for the first time, Morche tells
          you: set it in the <UI>New devices</UI> card on{" "}
          <UI>Discovery › Network</UI> (Owner).
        </P>
        <Table
          head={["Choice", "What's sent"]}
          rows={[
            [
              <UI key="a">Every new device</UI>,
              "A message for anything seen for the first time (the default).",
            ],
            [
              <UI key="u">Only unidentified ones</UI>,
              "Only devices Morche couldn't type, or with a randomised MAC: the ones nobody can name at a glance.",
            ],
            [
              <UI key="o">Don't send</UI>,
              "No message; the event below is still published.",
            ],
          ]}
        />
        <P>
          Messages go to the channels you tick, or the workspace's default
          channels. One device is one message with its address, type, maker, MAC
          and switch port; several found in the same read are one summary. Each
          new device is also the event <C>network.device_new</C>, for
          automations and webhooks.
        </P>
        <List>
          <li>
            The first read of a workspace's network is taken as what's normal:
            nothing is sent for it.
          </li>
          <li>
            A device a discovery rule ignores, and Morche's own servers, are
            never new: add an Ignore rule for a guest Wi-Fi range you don't want
            to hear about.
          </li>
          <li>
            Only devices are counted, by MAC: a known device that changes its
            address isn't new; it shows under <UI>Changed</UI>.
          </li>
        </List>
        <Example title="Shut a stranger out">
          An automation on <C>network.device_new</C> with a filter on the event
          runs a script on the firewall server that blocks the MAC, and posts to
          the team's channel.
        </Example>
      </>
    ),
  },
  {
    id: "network-troubleshooting",
    title: "When network discovery finds too little",
    body: (
      <Table
        head={["What you see", "Why, and what to do"]}
        rows={[
          [
            "Only the gateway and a few hosts",
            "No range is scanned: add one. Neighbour tables only know who talked to the server lately.",
          ],
          [
            "Hosts without MAC or maker",
            "The scanner has no root or sudo, or the range is routed (not its own subnet). Use a scanner inside that subnet, or add the router over SNMP/API: its ARP table has the MACs.",
          ],
          [
            "No switch ports on the map",
            "Ports come from the switches' MAC tables over SNMP (or a controller). Add an SNMP login the switches accept, and make sure SNMP is allowed from the scanner.",
          ],
          [
            "“nmap isn't installed”",
            "Install the tools from the range's dialog, or with the server's package manager (nmap, snmp/net-snmp-utils).",
          ],
          [
            "Docker containers listed",
            "A range covers a Docker network (172.17–31.x). Scan only your LAN, or add a rule: Ignore · Network devices · Servers named like *-1.",
          ],
        ]}
      />
    ),
  },
  {
    id: "discovery-sources",
    title: "Sources and how often they're read",
    body: (
      <>
        <P>
          The four tiles under the summary are the sources: <UI>Open ports</UI>,{" "}
          <UI>VM platforms</UI>, <UI>Cloud accounts</UI> and <UI>DNS zones</UI>,
          each with when it was last read, what it found and any problem (a
          server that refused SSH, an account whose key expired). Click one, or{" "}
          <UI>Sources</UI>, to:
        </P>
        <List>
          <li>turn a source off (it isn't read on the schedule any more);</li>
          <li>
            read it more or less often than the rest: every hour for cloud
            accounts, every week for DNS zones;
          </li>
          <li>
            <UI>Read now</UI> just that source.
          </li>
        </List>
        <P>
          A source left on <UI>As the workspace</UI> follows the interval in{" "}
          <UI>Settings</UI>; with <UI>Look on a schedule</UI> off there, no
          source runs by itself. Only findings of a source that answered are
          marked <UI>Not seen lately</UI>: a source that failed keeps what it
          had. Changing sources needs Owner.
        </P>
        <Recommended
          rows={[
            {
              setting: "Open ports",
              value: "Every 6 hours",
              why: "A new database shows up the same day.",
            },
            {
              setting: "VM platforms, cloud accounts",
              value: "Every day",
              why: "Machines change less often; each read calls their API.",
            },
            {
              setting: "DNS zones",
              value: "Every week",
              why: "New zones are rare.",
            },
          ]}
        />
      </>
    ),
  },
  {
    id: "relations",
    title: "Relations, impact and the map",
    body: (
      <>
        <P>
          Morche links what it sees: a database runs on a server, a site runs on
          a proxy and depends on the server it forwards to, a database backs up
          to a storage, a server runs on its virtual machine, which runs on its
          Proxmox cluster or vCenter. Add your own from an asset's{" "}
          <UI>Relations</UI> tab (runs on, uses, depends on, part of, licensed
          for…).
        </P>
        <P>
          The tab shows what the asset relies on, what relies on it, and{" "}
          <UI>If it goes down</UI>: who is affected. <UI>Map</UI> draws every
          relation; click an asset to light up its whole chain and see how many
          assets would be affected if it went down.
        </P>
      </>
    ),
  },
  {
    id: "owner-alerts",
    title: "Alerts to the owner's channels",
    body: (
      <P>
        Channels ticked under <UI>Also notify</UI> on a server's, database's or
        Proxmox cluster's asset also receive every alert rule notification about
        it, on top of the rule's own channels. Turn it off for the workspace in{" "}
        <UI>Settings</UI> › Owner alerts.
      </P>
    ),
  },
  {
    id: "access",
    title: "Who can do what",
    body: (
      <Table
        head={["Level on the workspace", "Can"]}
        rows={[
          ["Viewer", "See the inventory, coverage, map, owners and discovery."],
          ["Operator", "Also confirm reviews of any asset."],
          [
            "Engineer",
            "Add, edit, import, relate and delete assets; run discovery.",
          ],
          [
            "Owner",
            "Owner rules, settings, and see licence keys (each look is logged).",
          ],
        ]}
      />
    ),
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    body: (
      <List>
        <li>
          <strong>A server isn't in the inventory.</strong> It's in another
          workspace: the inventory follows the workspace picked in the sidebar.
        </li>
        <li>
          <strong>I can't delete an asset.</strong> It mirrors something Morche
          manages: remove that in its own section, or set it to Retired.
        </li>
        <li>
          <strong>An asset says “Removed from Morche”.</strong> Its source was
          deleted. Delete the asset, or keep it as retired for the record.
        </li>
        <li>
          <strong>Discovery missed a database.</strong> The server must be
          online and its login able to read process names (sudo -n); a database
          in a container is matched by its published port.
        </li>
      </List>
    ),
  },
]
