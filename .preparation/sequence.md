# Sequence

Machine ID: 01-50

## Student

### Creating API Container

(Host)Name: api-<id>
CT ID: 2<id>
Nesting: Yes
Unpriviledged: Yes
Add to HA: No
Pool: student<id>
Password
Confirm Password

Storage: local
Template: alpine-3.24.tar.xz

Storage: big
Disk Size: 4GiB

Cores: 1

Memory: 1024MiB
Swap: 0MiB

Network Interface 1:
Name: intra0
MAC address: auto
Bridge: intranet
VLAN Tag: none
Firewall: Yes
IPv4: Static
IPv4/CIDR: 10.0.<id>.1/16
Gateway (IPv4): none
IPv6: Static
IPv6/CIDR: none
Gateway (IPv6): none

Network Interface 2:
Name: ing0
MAC address: auto
Bridge: ingress
VLAN Tag: none
Firewall: Yes
IPv4: Static
IPv4/CIDR: 10.1.0.<id>/24
Gateway (IPv4): none
IPv6: Static
IPv6/CIDR: none
Gateway (IPv6): none
Firewall: Yes

### Setup API Container

```sh
wget -qO- http://10.0.0.1/repo | sh
mkdir -p /etc/docker
echo '{"insecure-registries":["10.0.0.2:5000"]}' > /etc/docker/daemon.json
apk add docker docker-cli-compose iptables
rc-update add docker default
service docker start

apk add iptables

export STUDENT_ID=1

# 1. Allow return traffic for incoming connections (10.1.0.x:3000) and DB replies
iptables -I DOCKER-USER 1 -i br-dbonly ! -o br-dbonly -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT

# 2. Allow container-initiated outbound traffic ONLY to Postgres at 10.0.x.2:5432
iptables -I DOCKER-USER 2 -i br-dbonly ! -o br-dbonly -d 10.0.${STUDENT_ID}.2 -p tcp --dport 5432 -j ACCEPT

# 3. Drop all other container-initiated outbound traffic
iptables -I DOCKER-USER 3 -i br-dbonly ! -o br-dbonly -j DROP

# 4. Block container from initiating connections to the host itself (allows docker-proxy replies)
iptables -I INPUT 1 -i br-dbonly -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -I INPUT 2 -i br-dbonly -j DROP

rc-update add iptables 
rc-service iptables save

wget http://10.0.0.1/docker-compose.yaml 

docker login 10.0.0.2:5000 -u esd -p 'workshop'

docker compose up -d
```


### Creating Database Virtual Machine

VM ID: 3<id>
Name: db-<id>
Add to HA: No
Resource Pool: student<id>

Use CD/DVD disc image file (iso)
Storage: local
ISO image: alpine-3.24.iso
Guest OS:
Type: Linux
Version: 7.x - 2.6 Kernel


Graphic card: Default
Machine: Default (virt)
SCSI Controller: VirtIO SCSI single
Qemu Agent: No
Firmware
BIOS: OVMF (UEFI)
Add EFI Disk: Yes
EFI Storage: big
Pre-Enroll keys: No
Add TPM: No

Disk:
Bus/Device: SCSI 0
Storage: big
Disk size (GiB): 4
Cache: Default (No cache)
Discard: No
IO thread: Yes

Sockets: 1
Cores: 1

Memory: 2048MiB

Bridge: intranet
VLAN Tag: no VLAN
Firewall: Yes
Model: VirtIO (paravirtualized)
MAC address: auto

### Setup Database Virtual Machine
```sh
setup-alpine
```

*TODO: Image Guide for Installation*

```sh
wget -qO- http://10.0.0.1/repo | sh
apk add postgresql
wget -qO- http://10.0.0.1/postgres-configure | sh
```

## Infrastructure

### Setup root.container-registry

```sh
apk add docker docker-cli-compose
rc-update add docker default && service docker start
apk add apache2-utils
mkdir -p /opt/registry/auth /opt/registry/data
htpasswd -Bbn esd 'workshop' > /opt/registry/auth/htpasswd
docker run -d \
  -p 5000:5000 \
  --restart=always \
  --name registry \
  -v /opt/registry/data:/var/lib/registry \
  -v /opt/registry/auth:/auth \
  -e "REGISTRY_AUTH=htpasswd" \
  -e "REGISTRY_AUTH_HTPASSWD_REALM=Registry Realm" \
  -e "REGISTRY_AUTH_HTPASSWD_PATH=/auth/htpasswd" \
  registry:2
```


### Setup root.apk-registry

```sh
apk add --no-cache darkhttpd curl
mkdir -p /var/www/localhost/htdocs/alpine/v3.24/main/aarch64
mkdir -p /var/www/localhost/htdocs/alpine/v3.24/community/aarch64

curl -fL https://dl-cdn.alpinelinux.org/alpine/v3.24/main/aarch64/APKINDEX.tar.gz \
  -o /var/www/localhost/htdocs/alpine/v3.24/main/aarch64/APKINDEX.tar.gz
curl -fL https://dl-cdn.alpinelinux.org/alpine/v3.24/community/aarch64/APKINDEX.tar.gz \
  -o /var/www/localhost/htdocs/alpine/v3.24/community/aarch64/APKINDEX.tar.gz

apk update
PKGS_POSTGRES=$(apk add --simulate postgresql | awk '{for(i=1;i<=NF;i++) if($i=="Installing") print $(i+1)}')
PKGS_DOCKER=$(apk add --simulate docker docker-cli-compose | awk '{for(i=1;i<=NF;i++) if($i=="Installing") print $(i+1)}')
apk fetch --recursive -o /var/www/localhost/htdocs/alpine/v3.24/community/aarch64 curl tcpdump net-tools iptables nano postgresql grub-efi dosfstools linux-lts openssl postgresql $PKGS_POSTGRES $PKGS_DOCKER
cp -al /var/www/localhost/htdocs/alpine/v3.24/community/aarch64/*.apk \
  /var/www/localhost/htdocs/alpine/v3.24/main/aarch64/

rc-update add darkhttpd default
service darkhttpd start

cat <<'EOF' > /var/www/localhost/htdocs/repo
#!/bin/sh
cat <<REPO > /etc/apk/repositories
http://10.0.0.1/alpine/v3.24/main
http://10.0.0.1/alpine/v3.24/community
REPO
apk update
EOF
```


### Setup root.dashboard
```sh
apk add python3 tzdata
setup-timezone
python3 dashboard.py
```