# ESD Workshop Proxmox - Enterprise Network Deployment

This document is **entirely human-curated**. Built to respect your time with dense, brief segments. Read closely and follow the instructions carefully.

It is structured via **collapsible sections**. Each includes generally all required information to achieve the specified objective without prior knowledge. 

You may choose to only use the ready-made commands, or to try and complete some objectives from first principles on your own. If you're unsure at any time, you can always go back to the provided solution. (Objectives **labeled `CUSTOM` are specific to this workshop and not generally applicable**. These need to be looked at even by the most experienced users.)

Sub-sections labeled ***More information* contain non-essential advanced insight** about the parameters and their functionality. Feel free to read if you're interested.

## Case Description

We are a company **hosting various different applications and projects**. These need to be **hosted on separate operating system instances**, as required by GDPR. **Your Task** is to **deploy an application** in our existing infrastructure. The application consists of an **API** and a **Database**. \
- **The API** is just one **Docker container** for now, and supposed to be hosted via **Docker Compose**, as other containers need to be added in the future. For better performance and easy mounting to other volumes, this stack should be deployed in a **LXC (Linux Container)**. 
- **The Database** needs to be deployed on a separate **Virtual Machine** per our contract.


### Deployment Overview

<details>
<summary> <b>IMPORTANT CONTEXT/REFERENCE</b> Graphs with the desired architecture topology </summary>

---

As described, this customer application contains these two parts:
![ESD Topology](/workshop/assets/esd-topology-1.svg)


This will sit in our infrastructure like this, behind our ingress proxy and gateway:
![ESD Topology](/workshop/assets/esd-topology-2.svg)


These parts all have separate following responsibilities:
![ESD Topology](/workshop/assets/esd-topology-3.svg)


These parts connect across different networks:
![ESD Topology](/workshop/assets/esd-topology-4.svg)

---

</details>


### Network Topology

<details>
<summary> <b>IMPORTANT CONTEXT/REFERENCE</b> Graph showing the desired network topology </summary>

---

In terms of concrete IP addresses of the various hosts within the networks, here is an overview of the desired configuration:
![ESD Network Topology](/workshop/assets/esd-network.svg)

---

</details>

## Getting started Deploying

Start by accessing the Proxmox Dashboard [here](https://mac-studio.tail3a29b9.ts.net:10000/).


<details>
<summary> <b>Objective:</b> Log into the Proxmox Dashboard. </summary>

---

Log in using the credentials provided to you.
![Login Dialog](/workshop/assets/dashboard/login.png)

> [!IMPORTANT]
> Make sure to select the correct Realm: **Proxmox VE authentication server**

![Subscription Warning](/workshop/assets/dashboard/subscription-warning.png)

Don't be scared! **This warning is normal**. It just indicates we are using *Proxmox Community Edition* and not paying for the optional *Proxmox Enterprise Edition* for this workshop.

---

![Dashboard](/workshop/assets/dashboard/dashboard.png)

You're in! Now you should be able to see the dashboard. It shows you **our Proxmox Datacenter**, with all of its **1 node**(s) **`pve`**. 

This node is our server we are working on. On there you can see **2 storages**:
- **`local`**: for internal **Proxmox Host storage** (where Proxmox OS is installed). It also contains the **CT Template and VM ISO** for the Alpine Linux Operating System **for later user**.
- **`big`**: an external storage device for storing **application servers' virtual hard disks**.

Finally, you see the **1 Resource Pool** **`studentXX`** you have access to. A dedicated **group that holds your VM's and CT's**, only specific users have access to.

---

![Node Dialog](/workshop/assets/dashboard/node-dialog.png)

To create a resource, **right click on the pve node**, and select which resource you want to create.

You can either create a **VM (Virtual Machine)** or a **CT (Linux Container)**. 

---

</details>

> [!CAUTION]
> When referencing `<Student ID>` in the following, please provide the **number at the end of your username**.\
> Either **_with_ the optional leading 0** (`student01` => `01`, `student22` => `22`)\
> or **_without_ the optional leading 0** (`student01` => `1`, `student22` => `22`).\
> Which is specified every time.

### Deploying the API 

#### Creation of the API Container (1/4)

<details>
<summary> <b>Objective:</b> Create the Container for running the API stack within. </summary>


---

![Create CT](/workshop/assets/dashboard/ct-create-1.png)

- Hostname: **`api-<Student ID>`** *(with leading 0)*
- CT ID: **`2<Student ID>`** *(with leading 0)*
- Resource Pool: **`student<Student ID>`** *(with leading 0)*
- Password / Confirm password: *choose your own. remember it!*

<details>
<summary> <i>More information</i> </summary>

- Hostname: Both the name of the container in the dashboard, and the hostname of the OS.
- CT ID: A positive integer globally unique identifier to this resource (VM/CT). Used in the CLI to name this specific resource.
- Node: The node in the datacenter the container will live on.
- Unprivileged container: If set to *no* (privileged), AppArmor protections are partially disabled. This allows the container to access the node's host system the container is running within. Used for when further privileges are necessary, e.g. when accessing PCIe Devices on the host.
- Nesting: Allows containers to run further containers within it. In this case, it's needed, as we are running Docker containers within this Linux Container.
- Add to HA: Add to the Proxmox High Availability Manager. This can be used for prioritizing and monitoring the container above others.
- Resource Pool: A group of resources. Useful for grouping VMs/CTs when there are loads of them and manage their collective permissions (like in this workshop).
- Password: The password that is set for the `root` user within the Container's Operating System.
- SSH public key(s): For more secure access to a shell to the container without a password.

</details>


---

![Create CT](/workshop/assets/dashboard/ct-create-2.png)

- Storage: **`local`**
- Template: **`alpine-3.24.tar.xz`**


---

![Create CT](/workshop/assets/dashboard/ct-create-3.png)

- Storage: **`big`**
- Disk size (GiB): **`4`**

<details>
<summary> <i>More information</i> </summary>

- Storage: The storage device where to access the virtual hard disk for the container disk.
- Disk size: Maximum allowed disk size for this virtual hard disk. The space is counted as allocated, but the virtual hard disk's file only grows, when actually written to.

</details>

---

![Create CT](/workshop/assets/dashboard/ct-create-4.png)

*no adjustment needed*


<details>
<summary> <i>More information</i> </summary>

- Cores: Maximum CPU cores that are allowed to be used sustained by this container. Cores are counted allocated, but only actually used when compute occurs. 

</details>

---

![Create CT](/workshop/assets/dashboard/ct-create-5.png)

- Memory (MiB): **`1024`**
- Swap (MiB): **`0`**


<details>
<summary> <i>More information</i> </summary>

- Memory: Maximum memory size that is allowed to be used by this container. Memory is counted allocated, but only actually used when allocated by the OS. 
- Swap: Maximum disk size that is allowed to be used by this container. Disk size is counted allocated, but only actually used when allocated by the OS. Used to temporarily overflow memory into, when memory is full. Commonly disabled to limit concurrent Disk I/O Operations, like in this case.

</details>


##### Network
![Create CT](/workshop/assets/dashboard/ct-create-6.png)

- Name: **`intra0`**
- Bridge: **`intranet`**
- IPv4/CIDR: **`10.0.<Student ID>.1/16`** *(without leading 0)*


<details>
<summary> <i>More information</i> </summary>

- Name: Name of the network socket registered within the Container's Operating System.
- Bridge: Network Bridge to connect this socket to.
- VLAN Tag: VLANs can be used to divide networks into different sections with different permissions. The Tag is used to identify such a slice.
- Firewall: Packets are routed through Proxmox's internal firewall.

</details>


##### DNS
![DNS](/workshop/assets/dashboard/ct-create-7.png)

*no adjustment needed*

</details>

<details>
<summary> <b>Objective:</b> Create a 2nd network interface for access to the 2nd network bridge not already attached. </summary>

---

![Create CT Network](/workshop/assets/dashboard/ct-create-network.png)

- Name: **`ing0`**
- Bridge: **`ingress`**
- IPv4/CIDR: **`10.1.0.<Student ID>/24`** *(without leading 0)*

<details>
<summary> <i>How do I get here?</i> </summary>

![Create CT Network](/workshop/assets/dashboard/ct-create-network-aid.png)

</details>

<details>
<summary> <i>More information</i> </summary>

- Name: Name of the network socket registered within the Container's Operating System.
- Bridge: Network Bridge to connect this socket to.
- VLAN Tag: VLANs can be used to divide networks into different sections with different permissions. The Tag is used to identify such a slice.
- Firewall: Packets are routed through Proxmox's internal firewall.

</details>

---
</details>


#### Software Setup of the API Container (2/4)

<details>
<summary> <b>Objective:</b> Access the container's Console </summary>

---

<img src="./assets/dashboard/ct-operate.png" />

<ul>
<li>When you select your container, you can choose to operate it by activating the <b>Console</b> Tab</li>
<li>You may Start, Shutdown or Stop <i>(immediate Hard Reset)</i> the container via the controls up top</li>
<li>When accessing the Console for the <b>first time</b>, you need to <b>login</b> with the <b>username: <code>root</code> and your chosen password.</b> When entering the password, there is no visual change; this is normal.</li>
<li>If you encounter a <b>blank screen</b> within the Console, just <b>press Enter</b> once to trigger a new line to be rendered. <i>This is due to log streaming only returning newly rendered lines.</i></li>
<li><b>Tip</b>: Use <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>V</kbd> or <kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>V</kbd> to paste content from your clipboard.</li>
</ul>
</details>



<details>
<summary> <code>CUSTOM</code> <b>Objective:</b> Add custom APK registry to the operating system </summary>

*Necessary, because the Container does not have direct internet access. Using a local registry to download packages instead.*

```sh
cat <<REPO > /etc/apk/repositories
http://10.0.0.1/alpine/v3.24/main
http://10.0.0.1/alpine/v3.24/community
REPO
```
</details>

---

<details>
<summary> <b>Objective:</b> Download and install Docker and Docker Compose. Configure Docker (mark registry as insecure). Start Docker.</summary>

---

```sh
# Register Custom Docker Container Registry as allowed insecure (HTTP) registry (if
mkdir -p /etc/docker
echo '{"insecure-registries":["10.0.0.2:5000"]}' > /etc/docker/daemon.json

# Install Docker and Docker Compose CLI
apk add docker docker-cli-compose

# Enable and start Docker Service (some permission errors are normal due to LXC separation!)
rc-update add docker default
service docker start
```

---

</details>

> [!IMPORTANT]
> Configure for the next step: run `export STUDENT_ID=xx`.\
>*(replace `xx` with your `<Student ID>` without leading 0)*

<details>
<summary> <b>Objective:</b> Download, install, and configure iptables Firewall Rules to allow only intended traffic </summary>

---

```sh
# Install iptables
apk add iptables

# Rule 1. Allow return traffic for incoming connections (10.1.0.x:3000) and DB replies
iptables -I DOCKER-USER 1 -i br-dbonly ! -o br-dbonly -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT

# Rule 2. Allow container-initiated outbound traffic ONLY to Postgres at 10.0.x.2:5432
iptables -I DOCKER-USER 2 -i br-dbonly ! -o br-dbonly -d 10.0.${STUDENT_ID}.2 -p tcp --dport 5432 -j ACCEPT

# Rule 3. Drop all other container-initiated outbound traffic
iptables -I DOCKER-USER 3 -i br-dbonly ! -o br-dbonly -j DROP

# Rule 4. Block container from initiating connections to the host itself (allows docker-proxy replies)
iptables -I INPUT 1 -i br-dbonly -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -I INPUT 2 -i br-dbonly -j DROP

# Enable and save iptables configuration
rc-update add iptables 
rc-service iptables save
```

---

</details>


<details>
<summary> <code>CUSTOM</code> <b>Objective:</b> Setup and start API Docker Compose Stack </summary>

---

```sh
# Download the docker-compose.yaml from the server
wget http://10.0.0.1/docker-compose.yaml 

# Login to the custom Docker Registry using username and password to be able to pull the image
docker login 10.0.0.2:5000 -u esd -p 'workshop'

# Start the Docker Compose Stack
docker compose up -d
```

---

</details>

### Deploying the Database

#### Creation of the Database Virtual Machine (3/4)

<details>
<summary> <b>Objective:</b> Create the Virtual Machine for running the Database within. </summary>


---

![Create VM](/workshop/assets/dashboard/vm-create-1.png)

- VM ID: **`3<Student ID>`** *(with leading 0)*
- Name: **`db-<Student ID>`** *(with leading 0)*
- Resource Pool: **`student<Student ID>`** *(with leading 0)*

<details>
<summary> <i>More information</i> </summary>

- VM ID: A positive integer globally unique identifier to this resource (VM/CT). Used in the CLI to name this specific resource.
- Name: Both the name of the virtual machine in the dashboard, and the hostname of the OS.
- Node: The node in the datacenter the virtual machine will live on.
- Add to HA: Add to the Proxmox High Availability Manager. This can be used for prioritizing and monitoring the machine above others.
- Resource Pool: A group of resources. Useful for grouping VMs/CTs when there are loads of them and manage their collective permissions (like in this workshop).

</details>


---

![Create VM](/workshop/assets/dashboard/vm-create-2.png)

- Select **`Use CD/DVD disc image file (iso)`**
- Storage: **`local`**
- ISO image: **`alpine-standard-3.24.4-aarch64.iso`**

<details>
<summary> <i>More information</i> </summary>

- ISO image: A virtual CD-ROM. Unlike the *CT Template* the API was created from, an ISO is a *live image*: it holds the installer that writes the Operating System onto the virtual hard disk itself.
- Guest OS: Only a hint to Proxmox about which Operating System is expected, so it can choose fitting defaults for the emulated hardware. It has no effect whatsoever on the software running inside.

</details>


---

![Create VM](/workshop/assets/dashboard/vm-create-3.png)

- EFI Storage: **`big`**
- Pre-Enroll keys: **`No`**

<details>
<summary> <i>More information</i> </summary>

- Graphic card: The emulated display adapter of the machine. Only used to render the Console. For a server that is never looked at directly, the default is fine.
- Machine: Which motherboard and chipset are emulated. The default is fine.
- SCSI Controller: The storage controller the virtual hard disks hang off. *VirtIO* is paravirtualized, so the guest talks to the host directly instead of through a fully emulated controller, which is far faster. *single* uses one request queue, which is all a single core can fill anyway.
- Qemu Agent: Installs Proxmox's guest daemon inside the OS, so the dashboard can read the machine's IP addresses and shut it down cleanly. Not used here.
- BIOS: Older computers used the *BIOS*, modern ones use *UEFI*. **`OVMF`** is the virtualized UEFI firmware.
- Add EFI Disk / EFI Storage: UEFI keeps its boot entries and signing keys on a small separate disk (~4MiB), which therefore needs a storage to live on as well.
- Pre-Enroll keys: Fills the EFI disk with the vendor Secure Boot keys. We install our own unsigned Operating System, so Secure Boot stays off, because otherwise the boot will fail as they do not match the virtual hard disk by default.
- Add TPM: A virtual Trusted Platform Module. Used to measure and seal secrets, e.g. for disk encryption. Not used here.

</details>


---

![Create VM](/workshop/assets/dashboard/vm-create-4.png)

- Storage: **`big`**
- Disk size (GiB): **`4`**

<details>
<summary> <i>More information</i> </summary>

- Bus/Device: Which controller and slot this disk is attached to. **`SCSI 0`** is the first disk on the VirtIO SCSI controller chosen before.
- Storage: The storage device where to access the virtual hard disk for the machine disk.
- Disk size: Maximum allowed disk size for this virtual hard disk. The space is counted as allocated, but the virtual hard disk's file only grows, when actually written to.
- Cache: Whether the host may buffer writes before they reach the physical disk. **`No cache`** passes every write straight through, which is slower, but the Database needs its commits to actually be on disk.
- Discard: Also known as TRIM. Reports blocks the OS freed back to the storage device, so thin provisioning can reclaim them. Left off here to keep the disk behaviour predictable.
- I/O thread: Disk operations are handled on a separate thread on the host, so the machine's single CPU core never has to wait for the disk itself.

</details>

---

![Create VM](/workshop/assets/dashboard/vm-create-5.png)

*no adjustment needed*


<details>
<summary> <i>More information</i> </summary>

- Sockets: Number of emulated physical CPUs. The OS sees Sockets × Cores cores in total.
- Cores: Maximum CPU cores that are allowed to be used sustained by this machine. Cores are counted allocated, but only actually used when compute occurs. 

</details>

---

![Create VM](/workshop/assets/dashboard/vm-create-6.png)

- Memory (MiB): **`2048`**


<details>
<summary> <i>More information</i> </summary>

- Memory: Memory size that is reserved for this machine. Unlike a container, which is only really given memory once it allocates it, a machine always holds on to the whole amount.
- Balloon device (Advanced): If set below Memory, the host may take the unused part back and give it to other machines while this one is idle. We keep the Database's full amount reserved.

</details>


##### Network
![Create VM](/workshop/assets/dashboard/vm-create-7.png)

- Bridge: **`intranet`**


<details>
<summary> <i>More information</i> </summary>

- Bridge: Network Bridge to connect this socket to. This is the only point where Proxmox is involved in the machine's networking. Everything about IP addresses is configured inside the Operating System.
- VLAN Tag: VLANs can be used to divide networks into different sections with different permissions. The Tag is used to identify such a slice.
- Firewall: Packets are routed through Proxmox's internal firewall.
- Model: Which network card is emulated. VirtIO is paravirtualized and thus much faster than a fully emulated one.

</details>

---

</details>

#### Software Setup of the Database Virtual Machine (4/4)


<details>
<summary> <b>Objective:</b> Access the container's Console </summary>

---

<img src="./assets/dashboard/vm-operate.png" />

<ul>
<li>When you select your container, you can choose to operate it by activating the <b>Console</b> Tab</li>
<li>You may Start, Shutdown or Stop <i>(immediate Hard Reset)</i> the container via the controls up top</li>
<li>When accessing the Console for the <b>first time</b>, you need to <b>login</b> with the <b>username: <code>root</code>.</b>After installation, you will also be asked for the your chosen password, you specified during the installation process. When entering the password, there is no visual change; this is normal.</li>
<li>Because this is a virtual screen, the ability to scale the output is limited. Pasting is also not possible.</li>
<li>Other than the container, the system will display it's boot sequence alongside OS selection. Wait for it to complete.</li>
<li>The screen saying "Display output is not active." is normal. Just wait a moment for the system to boot.</li>
</ul>

---

</details>

<details>
<summary> <b>Objective:</b> Boot the Alpine Installer on the new machine </summary>

---

After booting and logging in, enter the command below to start installation. 

<i>The default active keyboard layout is <code>en</code>, thus entering the <code>-</code> may need some other key pressed, depending on your keyboard layout. For <code>de-de</code> layouts, use <kbd>Shift</kbd> + <kbd>ß</kbd>.</i>
![VM Console](/workshop/assets/dashboard/installation-start.png)

```sh
# Start the interactive Alpine Installer
setup-alpine
```
---

</details>

<details>
<summary> <b>Objective:</b> Install Alpine Linux onto the machine's disk </summary>

---

Work through the Interactive CLI Installer. <br>Answers are confirmed with <kbd>Enter<kbd>. To keep the suggested default in the square brackets (e.g. <code>[none]</code>), type nothing and confirm.<br><i>If you enter a wrong value, either use the specified abort option to go back or restart the installer. Exit via <kbd>Ctrl</kbd> + <kbd>C</kbd> / <kbd>Cmd</kbd> + <kbd>C</kbd></i>

<ol>
<li><b>Select keyboard layout: [none]</b> <i>Your keyboard layout's language (from list above); e.g. <code>us</code>, <code>nl</code>, <code>de</code></i></li>
<li><b>Select variant (or 'abort')</b>: <i>Your keyboard layout's variant (from list above); e.g. <code>us</code>, <code>us-mac</code>, <code>nl</code>, <code>nl-mac</code>, <code>de</code>, <code>de-mac</code></i></li>
<li><b>Enter system hostname (fully qualified form, e.g. 'foo.example.org') [localhost]</b>: <i><code>db-{Student ID}</code> (with leading 0)</i></li>
<li><b>Available interfaces are: eth0.<br>Enter '?' for help on bridges, bonding and vlans.<br>Which one do you want to initialize? (or '?' or 'done') [eth0]</b>: <i>confirm</i></li>
<li><b>IPv4 address for eth0? (or 'dhcp', 'none', '?') [dhcp]</b>: <i><code>10.0.{Student ID}.2</code> (without leading 0)</i></li>
<li><b>Netmask? [24]</b>: <i><code>16</code></i></li>
<li><b>Gateway? (or 'none') [none]</b>: <i>confirm</i></li>
<li><b>IPv6 address for eth0? (or 'auto', 'dhcp', 'none', '?') [auto]</b>: <i><code>none</code></i></li>
<li><b>Do you want to do any manual network configuration? (y/n) [n]</b>: <i>confirm</i></li>
<li><b>DNS domain name? (e.g. 'bar.com')</b>: <i><code>local</code> or nothing</i></li>
<li><b>DNS nameserver(s)?</b>: <i>confirm</i></li>
<li><b>Changing password for root<br>New password:</b> : <i>choose your own. remember it! (when entering the password, there is no visual change; this is normal.)</i></li>
<li><b>Retype password:</b>: <i>type the same password again. (when entering the password, there is no visual change; this is normal.)</i></li>
<li><b>Which timezone are you in? (or '?' or 'none') [UTC]</b>: <i><code>Europe/Amsterdam</code> or <code>none</code></i></li>
<li><b>HTTP/FTP proxy URL? (e.g. 'http://proxy:8080', or 'none') [none]</b>: <i>confirm</i></li>
<li><b>Which NTP client to run? ('busybox', 'openntpd', 'chrony' or 'none') [busybox]</b>: <i><code>none</code></i></li>
<li><b>Enter mirror number or URL: [1]</b>: <i><code>http://10.0.0.1/alpine/v3.24/main</code></i></li>
<li><b>Setup a user? (enter a lower-case loginname, or 'no') [no]</b>: <i>confirm</i></li>
<li><b>Which ssh server? ('openssh', 'dropbear' or 'none') [openssh]</b>: <i><code>none</code></i></li>
<li><b>Which disk(s) would you like to use? (or '?' for help or 'none') [none]</b>: <i><code>sda</code></i></li>
<li><b>How would you like to use it? ('sys', 'data', 'crypt', 'lvm' or '?' for help) [?]</b>: <i><code>sys</code></i></li>
<li><b>WARNING: Erase the above disk(s) and continue? (y/n) [n]</b>: <i><code>y</code></i></li>
</ol>

If done correctly, you should see the message: <b>Installation is complete. Please reboot.</b><br>
In that case, congrats! You have successfully installed Alpine Linux.

<i>If you encounter any issues you don't know how to resolve, please raise your hand and ask for help.</i>

---

</details>



<details>
<summary> <b>Objective:</b> Boot the machine from its own disk and log in </summary>

---

If you see the message <b>Installation is complete. Please reboot.</b>, you may continue here.

Type <code>reboot</code> to restart the machine and boot into the installed system.

This will restart the machine and boot into the installed system. 
<i>Should the machine return into the live Installer instead of the installed system, the CD-ROM might be still first in the boot order. Put the hard disk in front of it under **Machine → Options → Boot Order**, and restart the machine.</i>

---

![Login](./assets/dashboard/vm-login.png)

On boot, you will be prompted to log in with the username `root` and the password you set during installation. <i>When entering the password, there is no visual change; this is normal.</i>

---

</details>


<details>
<summary> <code>CUSTOM</code> <b>Objective:</b> Add custom APK registry to the operating system </summary>

---

*Necessary, because the Virtual Machine does not have direct internet access. Using a local registry to download packages instead.*

```sh
# Add custom APK registry
wget -qO- http://10.0.0.1/repo | sh
```

<details>
<summary> <i>More information</i> </summary>
The script fetched and executed runs the same commands as adding the repository for the API Container, but it is provided as a script to omit typing everything out.

</details>

---

</details>


<details>
<summary> <b>Objective:</b> Download and install PostgreSQL </summary>

---

```sh
# Install PostgreSQL
apk add postgresql
```
</details>

---

<details>
<summary> <code>CUSTOM</code> <b>Objective:</b> Configure and start the Database </summary>

---

```sh
# Download and run the workshop's Database configuration
wget -qO- http://10.0.0.1/postgres-configure | sh
```

---

<details>
<summary> <i>More information</i> </summary>

---

This script does these things in this order:

- Enables and starts the PostgreSQL service
- Sets `listen_addresses = '*'`: PostgreSQL only accepts connections from the machine itself by default. This makes it listen on its intranet address as well.
- Sets `ssl = off`: Encrypted connections would need certificates that neither side has. This is fine for this workshop scenario.
- Adds a rule to `pg_hba.conf`: PostgreSQL's own allow list, which sits on top of the network. Exactly one client is admitted: the API machine at `10.0.<Student ID>.1` *(without leading 0)*, checking its password with `scram-sha-256`.
- Creates the user `esd` with the password `workshop`, the database `esd`, and grants that user full rights on it.
- Creates the table `tenant` and inserts the single row holding your group id. This is the very row the API reads back later.
- Restarts PostgreSQL, so the new configuration is loaded.

</details>

---

</details>

### Done.?

<details>
<summary> <b>Objective:</b> Verify the API and Database are working </summary

---

Well done! You have successfully deployed the application consisting of an API and a Database in our Proxmox infrastructure.<br> 
You can check if everything is done correctly, by running the following command in the API Container's console:

```sh
# Install curl for making HTTP requests to the API
apk add curl

# Make a request to the API and check if it returns the expected result *(without leading 0)*
curl http://10.1.0.<Student ID>:3000/group
```

If you see the response `{"group": <Student ID> }` *(without leading 0)*, everything is working as expected. Congratulations! <br>
Your machine should now display as **SUCCESS** on the dashboard on the presentation screen.

---

</details>