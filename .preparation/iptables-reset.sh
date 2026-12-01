iptables -P INPUT ACCEPT
iptables -P FORWARD ACCEPT
iptables -P OUTPUT ACCEPT

iptables -F
iptables -t nat -F
iptables -t mangle -F
iptables -t raw -F

iptables -X
iptables -t nat -X
iptables -t mangle -X
iptables -Z

service docker restart