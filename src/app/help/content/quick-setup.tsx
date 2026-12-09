import {
  C,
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

export const quickSetup: GuideSection[] = [
  {
    id: "what",
    title: "What Quick setup does",
    body: (
      <>
        <P>
          A new server usually needs the same things before it's ready: updates,
          a firewall, fail2ban, a safer SSH, a correct clock, swap and alerts.{" "}
          <UI>Quick setup</UI> (in a server's Security group) looks the server
          over in one go, says which of these are already in place, and walks
          you through the rest one step at a time.
        </P>
        <P>
          Nothing happens until the last step: you pick what to do, look it
          over, and press <UI>Run</UI>. Morche then does every picked step in
          the background, one after another, and shows how each one went. A step
          that fails doesn't stop the others.
        </P>
      </>
    ),
  },
  {
    id: "how",
    title: "Setting a server up",
    body: (
      <>
        <Steps>
          <>
            Open the server and choose <UI>Quick setup</UI>. The left column
            lists the steps: a tick means it's in place, a filled number means
            Morche will do it.
          </>
          <>
            Go through the steps with <UI>Next</UI>. Each one says what the
            server has now and why it matters. Steps marked <UI>Recommended</UI>{" "}
            start switched on; switch any step on or off, and set its options.
          </>
          <>
            On <UI>Review and run</UI>, check the list and press <UI>Run</UI>.
            Firewall and SSH changes ask once more, since they change who can
            get in.
          </>
          <>
            Watch the steps finish, or leave the page: the run goes on and shows
            in <See guide="tasks" />. When it's done, the results say what
            happened in each step and offer a restart if updates need one.
          </>
        </Steps>
        <Tip>
          Run it again whenever you like: steps already in place are skipped, so
          it also works as a checkup.
        </Tip>
      </>
    ),
  },
  {
    id: "steps",
    title: "The steps",
    body: (
      <Table
        head={["Step", "What Morche does"]}
        rows={[
          [
            "Install updates",
            "Upgrades the packages (every update, security only, or a full upgrade on apt).",
          ],
          [
            "Automatic security updates",
            "Installs unattended-upgrades (apt) or dnf-automatic (dnf) and turns it on.",
          ],
          [
            "Firewall",
            "Installs ufw (or firewalld on RHEL and SUSE) if needed, lets in SSH and the ports you add, and turns it on.",
          ],
          ["Fail2ban", "Installs fail2ban and turns on the sshd jail."],
          [
            "Safer SSH",
            "Writes /etc/ssh/sshd_config.d/00-morche.conf: root login, passwords, tries, sign-in time, dead connections, X11.",
          ],
          [
            "Time zone and time sync",
            "Sets the time zone and turns time sync on.",
          ],
          [
            "Swap",
            "Adds a swap file at /swapfile (in /etc/fstab, so it stays after a restart).",
          ],
          ["Server name", "Renames the server and fixes /etc/hosts."],
          [
            "Alerts",
            "Adds alert rules in Morche for this server (down, disk full, memory, CPU) on the workspace's default channels.",
          ],
        ]}
      />
    ),
  },
  {
    id: "safety",
    title: "How it keeps you from being locked out",
    body: (
      <>
        <List>
          <li>
            The firewall always lets in the SSH port Morche uses, before it's
            turned on.
          </li>
          <li>
            Firewall and SSH changes are tested (<C>sshd -t</C> for SSH), then
            Morche signs in again over a brand-new connection. Only then is the
            change kept; otherwise the server undoes it by itself within 90
            seconds, even if Morche can't reach it any more.
          </li>
          <li>
            Morche refuses SSH settings that would lock itself out: no passwords
            while it signs in with a password, no root login while it signs in
            as root.
          </li>
          <li>
            Sessions already open stay open, and the server is never restarted
            without you.
          </li>
        </List>
        <Warn>
          Morche only checks that <em>it</em> can still sign in. Before turning
          passwords off, make sure everyone who uses the server has an SSH key
          on it.
        </Warn>
      </>
    ),
  },
  {
    id: "recommended",
    title: "Recommended settings",
    body: (
      <Recommended
        rows={[
          {
            setting: "Updates",
            value: "Every update",
            why: "Security-only leaves known bugs; a full upgrade can remove packages.",
          },
          {
            setting: "Firewall",
            value: "SSH plus only what the server serves",
            why: "Add 80 and 443 for a web server; nothing else unless you know it's needed.",
          },
          {
            setting: "Root login",
            value: "Never",
            why: "People sign in as themselves and use sudo, so the audit log says who did what.",
          },
          {
            setting: "Passwords",
            value: "Keys only",
            why: "Password guessing stops working; first give Morche a key (Edit server).",
          },
          {
            setting: "Swap",
            value: "The suggested size",
            why: "As much as the memory up to 2 GB, half of it above, at most 8 GB.",
          },
        ]}
      />
    ),
  },
  {
    id: "undo",
    title: "Taking a change back",
    body: (
      <>
        <P>
          Every step goes through the same path as its own page, so you can
          change or undo it there:
        </P>
        <List>
          <li>
            Firewall: the <See guide="firewall" /> page and its history.
          </li>
          <li>
            Fail2ban: the <See guide="fail2ban" /> page (jails, ban times, or
            remove it).
          </li>
          <li>
            SSH, swap, time and name: their changes are in the config history
            (the clock icon on <See guide="server-config" />
            ), with <UI>Go back</UI>.
          </li>
          <li>
            Automatic updates: the switch on the <See guide="packages" /> page.
          </li>
        </List>
      </>
    ),
  },
  {
    id: "troubleshooting",
    title: "When a step fails",
    body: (
      <>
        <P>
          The results show why; <UI>Log</UI> shows everything the server
          printed. Common reasons:
        </P>
        <Table
          head={["Message", "What to do"]}
          rows={[
            [
              "Needs root or sudo",
              "Morche's login can't act as root. Give it sudo without a password, or sign it in as root.",
            ],
            [
              "Would have cut Morche off",
              "The change was undone. Check the server's own firewall rules and sshd_config for settings that clash.",
            ],
            [
              "sshd doesn't take … from Morche's file",
              "An earlier line in sshd_config sets it; sshd uses the first value it reads. Remove that line, then run the step again.",
            ],
            [
              "Fail2ban was installed but didn't start",
              "Usually no log for a jail (a container without syslog). Open the Fail2ban page to turn that jail off.",
            ],
            [
              "Packages are being changed",
              "Another install or upgrade is running. Wait for it in Tasks, then run again.",
            ],
          ]}
        />
      </>
    ),
  },
]
