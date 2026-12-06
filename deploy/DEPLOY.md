# typing.ankisha.in par deploy kaise karein

Server IP: **187.55.162.92** · Domain: **typing.ankisha.in**

## Pehle check karein
- Domain panel me `typing` ka **A record → 187.55.162.92** hona chahiye (ho chuka hai).
- Server **Ubuntu ya Debian VPS** ho aur aapke paas **root / sudo SSH** ho.
- cPanel shared hosting hai to neeche "cPanel" wala section dekhein.

## Step 1 — Server me login (apne computer ke Terminal / PowerShell / PuTTY se)
```bash
ssh root@187.55.162.92
```

## Step 2 — Code download karein
Repository private hai, isliye GitHub username aur **Personal Access Token** maanga jayega
(GitHub → Settings → Developer settings → Personal access tokens → Fine-grained → sirf `typing` repo, "Contents: Read").
Password ki jagah token paste karein.
```bash
mkdir -p /var/www && cd /var/www && git clone https://github.com/ankishaskills-code/typing.git && cd typing
```

## Step 3 — Ek command se sab install
Apna email daalein (SSL certificate ke liye):
```bash
sudo bash deploy/install.sh typing.ankisha.in apna-email@gmail.com
```
5–10 minute lagenge. Aakhir me **admin ka password** dikhega — use likh lein.
Phir kholiye: **https://typing.ankisha.in** → login `admin` + wo password → Admin → Settings me password badal dein
aur institute ka naam/logo daal dein.

Script kya karti hai: Node.js 20, MariaDB (MySQL), Nginx, PM2 aur free SSL lagati hai; database aur random
secret keys banati hai; app ko port 3100 par chalati hai aur server restart hone par apne aap chalu karti hai.
Server par pehle se chal rahi doosri websites ko nahi chhedti.

## Baad me update (jab main GitHub par naya code daalun)
```bash
cd /var/www/typing && sudo bash deploy/update.sh
```

## Kaam ki commands
```bash
pm2 status
```
```bash
pm2 logs typing-tutor
```
```bash
pm2 restart typing-tutor
```

## Agar dikkat aaye
- **"Port 80 is used by another web server (Apache?)"** — server par Apache chal raha hai. Apache me ek
  VirtualHost bana kar `http://127.0.0.1:3100` par ProxyPass karna hoga; error mujhe bhejiye, main config de dunga.
- **"Port 3100 is already in use"** — doosra port do: `PORT=3200 sudo -E bash deploy/install.sh typing.ankisha.in email`
- **SSL failed** — DNS abhi update nahi hua; 30 minute baad `certbot --nginx -d typing.ankisha.in` chalayein.
- Koi bhi error aaye to uska screenshot / text bhejiye (password ya token kabhi mat bhejiye).

## cPanel / shared hosting
Agar SSH nahi hai aur panel me **"Setup Node.js App"** hai: Node 20 chunein, application root me code upload karein,
"Run NPM Install" karein, MySQL Databases se database banayein, `.env` file (`.env.example` dekh kar) banayein,
phir terminal se `npm run build && npm run db:setup` aur startup command `npm run start:prod`.
"Setup Node.js App" nahi hai to ye software us hosting par nahi chalega — VPS chahiye.
