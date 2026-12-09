import {
  A,
  C,
  Code,
  Example,
  type GuideSection,
  Keys,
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

export const access: GuideSection[] = [
  {
    id: "overview",
    title: "What it's for",
    body: (
      <>
        <P>
          Nothing in Morche opens without signing in. Each person gets their own
          account, and sees only the servers, storage and services they were
          given access to. The rules are enforced on the backend, so a hidden
          button is never the only thing standing in the way.
        </P>
        <Table
          head={["Who", "What they can do"]}
          rows={[
            [
              "Admin",
              "Everything, everywhere: members, groups, workspaces, registration",
            ],
            [
              "Member",
              "Only what a grant gives them, directly or through a group",
            ],
            [
              "Waiting for approval",
              "Can sign in but only sees a holding page; every API is closed",
            ],
            ["Blocked", "Can't sign in; sessions and terminals end at once"],
          ]}
        />
      </>
    ),
  },
  {
    id: "first-run",
    title: "The first account",
    body: (
      <>
        <P>
          While there are no users, the sign-in page shows a form that creates
          the first admin. It disappears for good once that account exists.
        </P>
        <Warn>
          Until then, anyone who can reach the panel can claim it. On a server
          reachable by others, set <UI>SETUP_TOKEN</UI> in the backend's
          environment: the form then asks for that token too.
        </Warn>
      </>
    ),
  },
  {
    id: "levels",
    title: "The four access levels",
    body: (
      <>
        <P>Each level includes everything from the ones above it.</P>
        <Table
          head={["Level", "On a server"]}
          rows={[
            [
              "Viewer",
              "Status, live resources, read-only lists of services, ports, cron and Linux users, network map",
            ],
            [
              "Operator",
              "Logs, reading and downloading files, restarting services, reboot",
            ],
            [
              "Engineer",
              "Terminal, editing files, cron (running a job included), services, fail2ban, Linux users",
            ],
            [
              "Owner",
              "Seeing the SSH password or key, editing or deleting the server, giving others access",
            ],
          ]}
        />
        <Table
          head={["Level", "On a storage"]}
          rows={[
            ["Viewer", "See it and list its files"],
            ["Operator", "Download"],
            ["Engineer", "Upload, change and delete files"],
            ["Owner", "See its keys, edit or delete it, give others access"],
          ]}
        />
        <Table
          head={["Level", "On a service"]}
          rows={[
            ["Viewer", "See it, open its link, read its note"],
            ["Operator", "Usernames, and showing or copying passwords"],
            ["Engineer", "Edit it; on the workspace, categories and order"],
            ["Owner", "Remove it, give others access, read the password log"],
          ]}
        />
        <Warn>
          A service's passwords start at Operator, not at Owner as a server's
          SSH secrets do. That's deliberate, since sharing logins is what{" "}
          <See guide="service-launcher" /> is for. Give Viewer to someone who
          should only see the links.
        </Warn>
        <Tip>
          The terminal starts at Engineer because a shell can do anything the
          SSH account can, whatever the panel's level says.
        </Tip>
      </>
    ),
  },
  {
    id: "grants",
    title: "Giving access",
    body: (
      <>
        <P>
          A grant gives a person or a group a level on a whole workspace or on
          one server, storage or service. If several apply, the highest wins: a
          Viewer on the workspace who is an Engineer on one server is an
          Engineer there.
        </P>
        <Steps>
          {[
            <>
              For one person or group, open <UI>Settings › Members</UI> or{" "}
              <UI>Groups</UI> and choose <UI>Manage access</UI> from the row's
              menu.
            </>,
            <>
              Choose the level at the top, then tick workspaces, servers,
              storage and services. Each one appears as a tag on the side;
              change its level from the tag, or remove it with its ×.
            </>,
            <>
              Press <UI>Save changes</UI>. Nothing applies before that, and{" "}
              <UI>Discard</UI> forgets what you did.
            </>,
          ]}
        </Steps>
        <List>
          <li>
            Type to search by name, address or tag. <UI>Enter</UI> picks the
            first match and clears the search, so you can pick several without
            touching the mouse; the arrow keys walk the list and <UI>Space</UI>{" "}
            ticks.
          </li>
          <li>
            <UI>Select all results</UI> picks everything a search found. A
            server-tag pill above the list picks every server with that tag.
            These pick today's servers: one tagged later doesn't get access by
            itself.
          </li>
          <li>
            <UI>Set all to…</UI> changes the level of everything selected.
          </li>
          <li>
            A row saying <UI>Engineer through ops</UI> already has that level
            from its workspace or a group. Tick it only to give more.
          </li>
        </List>
        <P>
          For one place instead, open the server's <UI>Access</UI> tab, the
          storage's <UI>Manage access…</UI> menu item, a service's{" "}
          <UI>Access</UI> menu item, or the workspace under{" "}
          <UI>Settings › Workspaces</UI>. Those apply immediately.
        </P>
        <P>
          Lowering or removing access takes effect at once and closes that
          person's open terminals and live streams on whatever they lost.
        </P>
        <Example title="A small team">
          <P>
            Make a group <UI>ops</UI> with Viewer on the <UI>Production</UI>{" "}
            workspace, so everybody on call can see what's happening. Give the
            two people who fix things Engineer on the workspace directly. Give a
            contractor Engineer on the one server they work on, and nothing
            else.
          </P>
        </Example>
      </>
    ),
  },
  {
    id: "members",
    title: "Members",
    body: (
      <>
        <P>
          <UI>Settings › Members</UI> lists everyone. <UI>Add member</UI> needs
          a username, name, email and a temporary password that they have to
          replace at first sign-in. You can set groups in the same form, and
          saving takes you straight to choosing their access.
        </P>
        <List>
          <li>
            <UI>Block</UI> signs them out and closes their terminals; their
            access stays for when you <UI>Unblock</UI> them.
          </li>
          <li>
            <UI>Set a temporary password</UI> is the way back in for a forgotten
            password. Morche doesn't send email yet.
          </li>
          <li>
            <UI>Sign out everywhere</UI> ends their sessions without changing
            anything else, for a lost laptop for example.
          </li>
          <li>
            <UI>Delete</UI> removes the account and its grants. Servers, storage
            and services stay.
          </li>
        </List>
        <Tip>
          You can have several admins. The last active admin can't be blocked,
          demoted or deleted, and nobody can do those to themselves.
        </Tip>
      </>
    ),
  },
  {
    id: "locked-out",
    title: "Locked out of every admin",
    body: (
      <>
        <P>
          If another admin can sign in, they can use{" "}
          <UI>Set a temporary password</UI>. If nobody can, reset the account
          from the command line on the machine that runs the backend, with the
          same environment or <UI>.env</UI> file. The backend can stay running.
        </P>
        <Code>bin/server reset-admin</Code>
        <P>
          It asks for the new password twice without showing it. With a source
          checkout, run <UI>make reset-admin</UI> instead. It then:
        </P>
        <List>
          <li>
            Sets the password, with the same rules as the panel: 12 to 128
            characters, and not the username.
          </li>
          <li>Signs the account out everywhere.</li>
          <li>
            Unblocks the account if it was blocked, and clears the failed
            sign-in count on it.
          </li>
        </List>
        <Table
          head={["Option", "What it does"]}
          rows={[
            [
              "-user NAME",
              "Which admin. Needed only when there are several; the error lists them.",
            ],
            ["-rename NEW", "Also changes the username."],
            [
              "-temporary",
              "Makes them choose a new password at next sign-in. Use it when you reset the account for someone else.",
            ],
          ]}
        />
        <Example title="A new username and password">
          <Code>bin/server reset-admin -user alice -rename alice.ops</Code>
          <Code>{`make reset-admin args="-user alice -rename alice.ops"`}</Code>
        </Example>
        <P>
          The command only works on admins; a member is reset from{" "}
          <UI>Settings › Members</UI>. In a script, pipe the password in as one
          line. It is never a command-line option, so it stays out of your shell
          history.
        </P>
        <Warn>
          The command runs outside the backend, so it can't close a terminal
          directly. Open connections end within a minute, but a shell left
          running can last until <UI>TERMINAL_DETACHED_TIMEOUT</UI> (15 minutes
          by default). If the old password may have leaked, restart the backend
          too.
        </Warn>
      </>
    ),
  },
  {
    id: "registration",
    title: "Public registration",
    body: (
      <>
        <P>
          Off by default. Turn it on under <UI>Settings</UI> and the sign-in
          page offers a sign-up form. New accounts wait under{" "}
          <UI>Settings › Members › Pending</UI>:
        </P>
        <List>
          <li>
            <UI>Approve</UI> opens their access page: choose groups and access,
            then press <UI>Approve</UI> there to activate them.
          </li>
          <li>
            <UI>Reject</UI> deletes the sign-up.
          </li>
        </List>
      </>
    ),
  },
  {
    id: "workspaces",
    title: "Workspaces",
    body: (
      <>
        <P>
          Admins create workspaces under <UI>Settings › Workspaces</UI>. Every
          server, storage and service belongs to exactly one. A new one lands in
          the workspace selected in the sidebar.
        </P>
        <P>
          To move something, open the workspace and use{" "}
          <UI>Move to workspace…</UI> on its row, or <UI>Move all…</UI>. Grants
          on the old workspace stop covering it; grants directly on that server,
          storage or service stay. A moved service leaves its category, since
          categories belong to a workspace. A workspace can only be deleted once
          it's empty.
        </P>
      </>
    ),
  },
  {
    id: "workspace-logo",
    title: "A workspace's logo",
    body: (
      <>
        <P>
          Each workspace has a small picture that shows in the sidebar's
          workspace switcher, the phone's <UI>More</UI> sheet and the workspaces
          list, so you can tell them apart at a glance.
        </P>
        <Steps>
          {[
            <>
              Open <UI>Settings › Workspaces</UI> and press <UI>Edit</UI> on the
              workspace (or <UI>New workspace</UI>).
            </>,
            <>
              Under <UI>Logo</UI>, pick <UI>Letter</UI> (the first letter of the
              name), <UI>Icon</UI>, or <UI>Picture</UI>.
            </>,
            <>
              For a letter or an icon, choose a color. For a picture, press{" "}
              <UI>Choose image</UI>: PNG, JPEG, GIF, WebP, ICO or SVG, up to 1
              MB.
            </>,
            <>
              Press <UI>Save</UI>. The picture uploads right after the workspace
              is saved.
            </>,
          ]}
        </Steps>
        <Example title="Production and staging side by side">
          Give <C>Production</C> a red shield icon and <C>Staging</C> an amber
          wrench, so nobody runs something in the wrong one by mistake.
        </Example>
        <Recommended
          rows={[
            {
              setting: "Picture",
              value: "Square, transparent background",
              why: "It's shown small and isn't cropped.",
            },
            {
              setting: "Colors",
              value: "Clearly different per workspace",
              why: "Two shades of blue are easy to mix up.",
            },
          ]}
        />
        <Tip>
          Switching back to a letter or an icon deletes the uploaded picture.
          Only admins can change a workspace's logo.
        </Tip>
      </>
    ),
  },
  {
    id: "create",
    title: "Who can add servers",
    body: (
      <>
        <P>
          Adding servers, storage and services is a separate switch on a
          workspace grant, <UI>Can add servers, storage and services</UI>. It's
          on by default for Owners and off for everyone else, and only an admin
          can change it, so you can have an Owner who can't add machines or an
          Engineer who can.
        </P>
        <P>
          Workspace Owners also get <UI>Settings › Workspaces</UI>, limited to
          their own workspaces, where they can give others access inside them.
        </P>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <>
        <P>
          <A href="/account">Account</A>, at the bottom of the sidebar, changes
          your name, email and password. Changing the password signs out your
          other browsers and closes your terminals. <UI>Sign out everywhere</UI>{" "}
          ends every session, including this one; see{" "}
          <See guide="access" section="sessions" /> to end just one.
        </P>
      </>
    ),
  },
  {
    id: "two-factor",
    title: "Two-step sign-in",
    body: (
      <>
        <P>
          With two-step sign-in on, Morche asks for a 6-digit code from an app
          on your phone after your password. Someone who learns your password
          still can't get in without the phone. Any authenticator app works:
          Google Authenticator, Microsoft Authenticator, 1Password, Bitwarden,
          Authy and others.
        </P>
        <Steps>
          {[
            <>
              Open <A href="/account#two-factor">Account</A> ›{" "}
              <UI>Two-step sign-in</UI> and press{" "}
              <UI>Set up an authenticator app</UI>. Enter your password.
            </>,
            <>
              In the app, add an account and scan the QR code. On a phone, press{" "}
              <UI>Add to authenticator app</UI> instead, or type the key shown
              under the code.
            </>,
            <>
              Type the 6-digit code the app shows and press <UI>Turn on</UI>.
            </>,
            <>
              Keep the 10 <UI>recovery codes</UI>: copy them into a password
              manager or download them. They are shown only once.
            </>,
          ]}
        </Steps>
        <P>
          From then on, signing in asks for the code after the password. The
          code changes every 30 seconds and each one works once. You have five
          minutes and five tries; after that, enter the password again.
        </P>
        <Recommended
          rows={[
            {
              setting: "Admins",
              value: "On",
              why: "An admin's password reaches everything.",
            },
            {
              setting: "Recovery codes",
              value: "In a password manager",
              why: "Not on the same phone as the app.",
            },
            {
              setting: "Phone clock",
              value: "Set automatically",
              why: "Codes are worked out from the time.",
            },
          ]}
        />
        <Example title="Moving to a new phone">
          New phone? Press <UI>Move to a new phone</UI>, enter your password and
          a code from the old phone (or a recovery code), then scan the new QR
          code with the new phone and type its code. The old phone keeps working
          until then. You get new recovery codes, and your other browsers are
          signed out.
        </Example>
        <Tip>
          API tokens don't ask for a code: they were made by someone already
          signed in. Revoke a token you no longer trust under{" "}
          <See guide="api" section="tokens" />.
        </Tip>
      </>
    ),
  },
  {
    id: "two-factor-lost",
    title: "Lost phone or wrong codes",
    body: (
      <>
        <P>
          On the code screen, press <UI>Lost your phone?</UI> and enter one of
          your recovery codes instead. Each works once; the sign-in history
          marks a sign-in made with one, and the sign-in alert channels get a{" "}
          <UI>Recovery code used</UI> message (switch it in{" "}
          <A href="/settings/security#sign-in-alerts">Settings › Security</A>).
          Then set the app up again on a new phone and make new codes.
        </P>
        <P>
          No recovery codes either? An admin opens the member in{" "}
          <A href="/settings/members">Settings › Members</A> and chooses{" "}
          <UI>Turn off two-step sign-in…</UI> from its menu. The password alone
          works again. If the panel requires two-step sign-in, the person sets
          up a new app right after signing in.
        </P>
        <P>
          The only admin locked out? The <C>server reset-admin</C> command (see{" "}
          <See guide="access" section="locked-out" />) also turns off that
          admin's two-step sign-in.
        </P>
        <Table
          head={["Problem", "What to do"]}
          rows={[
            [
              "The code is always wrong",
              "Set the phone's date and time to automatic: codes depend on the clock.",
            ],
            [
              "The app shows several Morche entries",
              "Use the one with your username and this panel's address. Delete old ones after moving to a new phone.",
            ],
            [
              "“That took too long”",
              "More than five minutes passed after the password. Enter it again.",
            ],
            [
              "Running out of recovery codes",
              "Account shows how many are left. Press New recovery codes and confirm with your password and a code: the old ones stop working.",
            ],
          ]}
        />
      </>
    ),
  },
  {
    id: "require-two-factor",
    title: "Requiring two-step sign-in",
    body: (
      <>
        <P>
          A system admin decides who must use it in{" "}
          <A href="/settings/security#two-factor">Settings › Security</A> ›{" "}
          <UI>Two-step sign-in</UI>: <UI>Up to each person</UI>, <UI>Admins</UI>{" "}
          or <UI>Everyone</UI>. The card shows how many people already have it
          on.
        </P>
        <P>
          After saving, people the rule covers who have no app yet stay signed
          in, but see only a setup screen until they add one. Those covered
          can't turn it off, only move it to a new phone.
        </P>
        <Warn>
          You can only require it after turning it on for your own account, so
          saving can never lock you out.
        </Warn>
      </>
    ),
  },
  {
    id: "sessions",
    title: "Signed-in devices",
    body: (
      <>
        <P>
          <A href="/account#sessions">Account</A> › <UI>Signed-in devices</UI>{" "}
          lists every browser where you are signed in now: the device, its
          address, when it signed in and when it was last active. A green dot
          means it was used in the last two minutes; <UI>This device</UI> is the
          one you're on.
        </P>
        <Steps>
          {[
            <>
              Press <UI>Sign out</UI> on a row to end that session at once. Its
              next page goes to the sign-in screen and its terminals close.
            </>,
            <>
              <UI>Sign out the other devices</UI> ends all of them but this one,
              for example after using a shared computer.
            </>,
          ]}
        </Steps>
        <P>
          An admin sees the same list for anyone in{" "}
          <A href="/settings/members">Settings › Members</A>: open a member and
          look under <UI>Signed in on</UI>, with <UI>Sign-in history</UI> next
          to it.
        </P>
        <Tip>
          Don't recognise a device? Sign it out, then change your password: that
          signs out every other device too.
        </Tip>
      </>
    ),
  },
  {
    id: "sign-ins",
    title: "Sign-in history",
    body: (
      <>
        <P>
          Every sign-in, wrong password, sign-out and ended session is kept in
          the <A href="/recordings/sign-ins">Audit log</A> under{" "}
          <UI>Sign-ins</UI>, with the account, device and address. Admins see
          every account; everyone else sees only their own. Your last few are
          also on <A href="/account#sign-ins">Account</A>.
        </P>
        <Table
          head={["Mark", "Meaning"]}
          rows={[
            [
              "Failed sign-in",
              "A wrong password, a blocked account, too many tries, or an address not on the allowlist.",
            ],
            [
              "New address",
              "The first sign-in to that account from this network (the same /24 for IPv4, /64 for IPv6).",
            ],
            [
              "Still signed in",
              "That session is open now; end it from Signed-in devices.",
            ],
            [
              "Confirmed / Not them",
              "What the person answered when asked about a new address.",
            ],
          ]}
        />
        <P>
          Filter by result, account and period, or turn on{" "}
          <UI>New addresses</UI>. Click an address or account in the table to
          show only its rows.
        </P>
        <Example title="Who tried to guess a password this week?">
          <P>
            <UI>Any result</UI> › <UI>Failed sign-in</UI>, then{" "}
            <UI>Any time</UI> › <UI>Last 7 days</UI>. Click an address to see
            everything it did.
          </P>
        </Example>
      </>
    ),
  },
  {
    id: "sign-in-alerts",
    title: "Sign-in alerts",
    body: (
      <>
        <P>
          When someone signs in from a network their account hasn't used before,
          the panel asks them on their next page:{" "}
          <UI>New sign-in to your account. Was it you?</UI>{" "}
          <UI>Yes, it was me</UI> just records the answer;{" "}
          <UI>No, sign it out</UI> ends that session and its terminals at once.
          Change your password afterwards.
        </P>
        <P>
          An admin can also have these sent as messages, in{" "}
          <A href="/settings/security#sign-in-alerts">Settings › Security</A>:
        </P>
        <Steps>
          {[
            <>
              Turn on <UI>Sign-in from a new address</UI>,{" "}
              <UI>Repeated wrong passwords</UI> (several wrong passwords for one
              account within 15 minutes) and <UI>Recovery code used</UI> (a
              two-step recovery code instead of the app, to sign in or to change
              the two-step sign-in; on by default).
            </>,
            <>
              Under <UI>Send to</UI>, tick the channels to use (up to 20, from
              any workspace). Channels are made under{" "}
              <A href="/alerts/channels">Alerts › Channels</A>; see{" "}
              <See guide="alerts" />.
            </>,
            <>
              Press <UI>Save</UI>. The message links to the sign-in history.
            </>,
          ]}
        </Steps>
        <Tip>
          A very first sign-in of an account isn't called out: only a new
          network after it has been used.
        </Tip>
      </>
    ),
  },
  {
    id: "allowlist",
    title: "Allowed addresses (allowlist)",
    body: (
      <>
        <P>
          With the allowlist on, only the listed addresses and ranges can reach
          the panel at all, the sign-in page included. Anyone else gets a{" "}
          <UI>not allowed</UI> page and can't try a password. The monitoring
          push URLs and the health check stay open, so heartbeats keep arriving.
        </P>
        <Steps>
          {[
            <>
              Open <A href="/settings/security">Settings › Security</A> (admins
              only).
            </>,
            <>
              Check <UI>Your address</UI>. If it says <UI>Not in the list</UI>,
              press <UI>Add my address</UI> first.
            </>,
            <>
              Add the other addresses: one per row, with an optional note. Paste
              a list into an address field to add many rows at once.
            </>,
            <>
              Turn the switch on and press <UI>Save</UI>.
            </>,
          ]}
        </Steps>
        <Table
          head={["Entry", "Allows"]}
          rows={[
            ["203.0.113.7", "That one address."],
            [
              "203.0.113.0/24",
              "203.0.113.0 to 203.0.113.255 (an office network).",
            ],
            ["2001:db8:42::/48", "An IPv6 network."],
            [
              "10.8.0.0/24",
              "Everyone on a VPN that hands out those addresses.",
            ],
          ]}
        />
        <Warn>
          Morche won't save a list that is on and leaves out your own address,
          so you can't lock yourself out by accident. If your address changes
          later (a new ISP, travelling), you will be. Prefer a VPN or an office
          range over a home address.
        </Warn>
        <P>
          Locked out anyway? On the machine that runs the backend, with the same
          environment or <UI>.env</UI> file:
        </P>
        <Code>bin/server allowlist off</Code>
        <P>
          It turns the list off (the entries stay) and works within a minute;{" "}
          <C>bin/server allowlist show</C> prints the list. With a source
          checkout use <C>go run ./cmd/server allowlist off</C>.
        </P>
        <Tip>
          Behind a reverse proxy or load balancer, every visitor looks like the
          proxy's own address. Start the backend with <C>TRUST_PROXY=true</C>{" "}
          there so it reads the real address from <C>X-Forwarded-For</C>; the
          page warns when your address looks private. Never set it when the
          backend is reachable directly, or anyone could fake their address.
        </Tip>
      </>
    ),
  },
  {
    id: "theme",
    title: "Light and dark theme",
    body: (
      <>
        <P>
          The panel comes in a light and a dark theme. <UI>Light</UI> is the
          default; <UI>System</UI> follows your device's setting and switches by
          itself when the device does (for example at sunset).
        </P>
        <Steps>
          {[
            <>
              Open the menu under your name at the bottom of the sidebar and
              pick <UI>Light</UI>, <UI>Dark</UI> or <UI>System</UI>.
            </>,
            <>
              Or open <A href="/account">Account</A> › <UI>Appearance</UI> (on a
              phone: <UI>More</UI> › <UI>Account</UI>).
            </>,
            <>
              Or press <Keys>Ctrl+K</Keys> (<Keys>⌘K</Keys> on a Mac) and type{" "}
              <C>dark</C> or <C>light</C>.
            </>,
          ]}
        </Steps>
        <Tip>
          The choice is saved in this browser, not your account, so a phone and
          a laptop can differ. Other open tabs follow at once.
        </Tip>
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
            setting: "Public registration",
            value: "Off",
            why: "Turn it on only for an onboarding window. Pending accounts can't do anything, but the fewer the better.",
          },
          {
            setting: "Grants",
            value: "On groups",
            why: "Change access for a whole team in one place; use direct grants for exceptions.",
          },
          {
            setting: "Default level",
            value: "Viewer",
            why: "Raise it when someone needs it. Terminal access is effectively the machine.",
          },
          {
            setting: "Admins",
            value: "Two",
            why: "One to work, one spare in case that account is locked out.",
          },
          {
            setting: "Allowlist",
            value: "VPN or office range",
            why: "The sign-in page isn't even reachable from elsewhere. Avoid home addresses: they change.",
          },
          {
            setting: "Sign-in alerts",
            value: "Both on, to a team channel",
            why: "A new address or a password-guessing burst reaches someone right away.",
          },
          {
            setting: "SETUP_TOKEN",
            value: "Set in production",
            why: "Nobody can claim a fresh install before you do.",
          },
        ]}
      />
    ),
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    body: (
      <Table
        head={["What you see", "What to do"]}
        rows={[
          [
            "Nobody remembers an admin password",
            "Run bin/server reset-admin on the backend's machine. See “Locked out of every admin” above.",
          ],
          [
            "“Too many attempts” right after reset-admin",
            "It clears the count on the account, not the one on your address. Wait up to 15 minutes, or sign in from another address.",
          ],
          [
            "“Waiting for approval” after signing in",
            "An admin has to approve you under Settings › Members.",
          ],
          [
            "Asked for a new password straight after signing in",
            "An admin set a temporary password. Choose your own to continue.",
          ],
          [
            "A server someone mentioned isn't in my list",
            "You have no access to it. It doesn't show at all, and its link says not found. Ask an admin or the workspace's owner.",
          ],
          [
            "“You need operator access for this”",
            "You can see the page but not do this. Someone has to raise your level.",
          ],
          [
            "My terminal closed by itself",
            "Your access dropped, your account was blocked, or your password changed.",
          ],
          [
            "Can't delete a workspace",
            "It still holds servers, storage or services. Move them out first.",
          ],
          [
            "“That image is over 1 MB” or the logo didn't upload",
            "Shrink the picture under 1 MB and use PNG, JPEG, GIF, WebP, ICO or SVG. The workspace itself was saved; edit it and choose the image again.",
          ],
          [
            "Can't block or delete an admin",
            "They are the last active admin. Make another one first.",
          ],
          [
            "“N changes weren't saved” on the access page",
            "Those changes stay selected and the rest went through. Read the message, fix the cause, and press Save changes again.",
          ],
          [
            "“This address isn't allowed” page",
            "The allowlist is on and your address isn't in it. Ask an admin to add it, or run bin/server allowlist off on the backend's machine.",
          ],
          [
            "Everyone shows the same address in Sign-ins",
            "The backend sits behind a proxy: start it with TRUST_PROXY=true so it reads X-Forwarded-For.",
          ],
          [
            "Signing in works but I'm sent straight back",
            "The session cookie isn't being kept. The panel and the API have to be on the same site, and over HTTPS unless COOKIE_INSECURE is set for local use.",
          ],
        ]}
      />
    ),
  },
  {
    id: "related",
    title: "Related",
    body: (
      <P>
        <See guide="getting-started" section="workspaces" /> ·{" "}
        <See guide="servers" /> · <See guide="storage" /> ·{" "}
        <See guide="service-launcher" />
      </P>
    ),
  },
]
