# ESD Workshop Proxmox - Enterprise Network Deployment

This Document is **entirely carefully created by a human**. Please take your time to read the brief segments. **Follow instructions carefully!**

Based on your experience, you may opt to use the ready-made commands or try to complete them by heart. This document is structured via **collapsible sections**. These include more information and help on achieving the objectives. 

Sections labeled ***More information* contain non-essential advanced insight** about the parameters and their functionality. Feel free to read if you're interested.

## Case Description

We are a company **hosting various different applications and projects**. These need to be **hosted on separate machines**, as required by GDPR. **Your Task** is to **deploy an application** in our existing infrastructure. The application consists of an **API** and a **Database**. \
- **The API** is just one **Docker container** for now, and supposed to be hosted via **Docker Compose**, as other containers need to be added in the future. For better performance and easy mounting to other volumes, this stack should be deployed in a **LXC (Linux Container)**. 
- **The Database** needs to be deployed on another **Virtual Machine** per our contract.


### Deployment Overview

As described, this customer application contains these two parts:
![ESD Topology](/workshop/assets/esd-topology-1.svg)


This will sit in our infrastructure like this, behind our ingress proxy and gateway:
![ESD Topology](/workshop/assets/esd-topology-2.svg)


These parts all have separate following responsibilities:
![ESD Topology](/workshop/assets/esd-topology-3.svg)


These parts connect across different networks:
![ESD Topology](/workshop/assets/esd-topology-4.svg)


### Network Topology

In terms of concrete IP addresses of the various hosts within the networks, here is an overview of the desired configuration:
![ESD Network Topology](/workshop/assets/esd-network.svg)

## Getting started Deploying

You can access the Proxmox Dashboard [here](https://mac-studio.tail3a29b9.ts.net:10000/).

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

> [!CAUTION]
> When referencing `<Student ID>` in the following, please provide the **number at the end of your username**.\
> Either **_with_ the optional leading 0** (`student01` => `01`, `student22` => `22`)\
> or **_without_ the optional leading 0** (`student01` => `1`, `student22` => `22`).\
> Which is specified every time.

### Deploying the API 

#### Creation of the API Container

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

- Cores: **`1`**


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

*No adjustment needed*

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
</details>


#### Software Setup of the API Container

<details>
<summary> <b>Objective:</b> Access the container's Console </summary>
<img src="./assets/dashboard/ct-operate.png" />

<ul>
<li>When you select your container, you can choose to operate it by activating the <b>Console</b> Tab</li>
<li>You may Start, Shutdown or Stop <i>(immediate Hard Reset)</i> the container via the controls up top</li>
<li>When accessing the Console for the <b>first time</b>, you need to <b>login</b> with the <b>username: <code>root</code> and your chosen password.</b> When entering the password, there is no visual change; this is normal.</li>
<li>If you encounter a <b>blank screen</b> within the Console, just <b>press Enter</b> once to trigger a new line to be rendered. <i>This is due to log streaming only returning newly rendered lines.</i></li>
<li><b>Tip</b>: Use <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>V</kbd> or <kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>V</kbd> to paste content from your clipboard.</li>
</ul>
</details>



<details open>
<summary> <b>Objective:</b> Add custom APK registry to the operating system </summary>

*Necessary, because the Container does not have direct internet access. Using a local registry to download packages instead.*

```sh
cat <<REPO > /etc/apk/repositories
http://10.0.0.1/alpine/v3.24/main
http://10.0.0.1/alpine/v3.24/community
REPO
```
</details>


<details>
<summary> <b>Objective:</b> Download, install, configure, and start Docker </summary>

```sh
# Register Custom Docker Container Registry as allowed insecure (HTTP) registry
mkdir -p /etc/docker
echo '{"insecure-registries":["10.0.0.2:5000"]}' > /etc/docker/daemon.json

# Install Docker and Docker Compose CLI
apk add docker docker-cli-compose

# Enable and start Docker Service (some permission errors are normal due to LXC separation!)
rc-update add docker default
service docker start
```
</details>

> [!IMPORTANT]
> Configure for the next step: run `export STUDENT_ID=xx`.\
>*(replace `xx` with your `<Student ID>` without leading 0)*



<details>
<summary> <b>Objective:</b> Download, install, and configure iptables Firewall Rules </summary>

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

# Enable and start iptables
rc-update add iptables 
rc-service iptables save
```
</details>


<details>
<summary> <b>Objective:</b> Setup and start API Docker Compose Stack </summary>

```sh
# Download the docker-compose.yaml from the server
wget http://10.0.0.1/docker-compose.yaml 

# Login to the custom Docker Registry using username and password
docker login 10.0.0.2:5000 -u esd -p 'workshop'

# Start the Docker Compose Stack
docker compose up -d
```
</details>

### Deploying the Database

#### Creation of the Database Virtual Machine