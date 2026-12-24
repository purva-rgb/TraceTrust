# TraceTrust

TraceTrust helps spot fake or swapped laptops. Each laptop gets a QR label, and every handover from manufacturer to distributor to retailer is signed and recorded on a blockchain. If the records don't add up, TraceTrust raises an alert and shows the evidence.

![TraceTrust home page with the form for checking a laptop's record](docs/screenshots/home.jpg)

> This is a hackathon prototype. It flags suspicious histories, but it cannot prove that a laptop is genuine.

## What it does

- **Register:** the manufacturer adds a laptop and prints its QR label.
- **Send and receive:** the receiver checks the box and seal before accepting. A mismatch stops the handover.
- **Verify:** anyone can check a laptop's record without signing in.
- **Alert:** copied QR codes, impossible travel, wrong boxes or seals, and changed records are flagged.

![Alerts page with the evidence for one box and the freeze and dismiss buttons](docs/screenshots/alerts.jpg)

The screenshots use demo data.

## Built with

React and Vite, FastAPI, SQLite, Solidity and Hardhat.

## Run it

You need Python 3.11 or newer and Node.js.

**1. Install the backend**

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

On macOS or Linux, use `source .venv/bin/activate` for the second line.

**2. Create the demo accounts** (once)

```bash
python -m backend.scripts.bootstrap_local
```

This backs up and updates the database, then saves the demo passwords in `.env`. Never commit that file.

**3. Start the API**

```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

**4. Start the web app** in a second terminal

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. You don't need a blockchain node: the API uses a built-in stand-in when none is running.

## Try it

Sign in with these emails and the passwords from `.env`:

| Role | Email |
| --- | --- |
| Manufacturer | `manufacturer@tracetrust.demo` |
| Distributor | `distributor@tracetrust.demo` |
| Retailer | `retailer@tracetrust.demo` |

1. As the manufacturer, register a laptop and send it to the distributor.
2. As the distributor, enter a wrong seal ID. The handover is refused and an alert opens.
3. Enter the correct seal ID and accept the shipment.
4. Sign out and check the laptop from the home page.

Alert emails are saved in `mail_outbox/` unless you set up SMTP in `.env`.

## Tests

```bash
pytest
```

## More details

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design and [DEMO_LABELS.md](DEMO_LABELS.md) for sample product IDs.
