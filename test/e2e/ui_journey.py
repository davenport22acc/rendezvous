"""Browser end-to-end journey (Playwright, Python). Run: python3 test/e2e/ui_journey.py [base_url]
Two humans without agents: organizer creates a trip in the web UI, friend joins via invite link,
both block days, organizer generates proposals, both vote, both see the execution plan."""
import sys, os, re
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8787"
SHOTS = os.environ.get("SHOTS", "test/e2e/screenshots")
os.makedirs(SHOTS, exist_ok=True)

def shot(page, name):
    page.screenshot(path=f"{SHOTS}/{name}.png", full_page=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    phone = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    org = browser.new_context(**phone).new_page()
    errors = []
    org.on("pageerror", lambda e: errors.append(str(e)))

    org.goto(BASE + "/")
    shot(org, "01-landing")
    org.fill("#title", "Climbing weekend")
    org.fill("#from", "2026-11-06")
    org.fill("#to", "2026-11-22")
    org.fill("#len", "3")
    opt = org.locator("#opts .opt").first.locator("input")
    opt.nth(0).fill("Arco"); opt.nth(1).fill("Arco"); opt.nth(2).fill("400"); opt.nth(3).fill("climbing, lake")
    org.click("#addOpt")
    opt2 = org.locator("#opts .opt").nth(1).locator("input")
    opt2.nth(0).fill("Frankenjura"); opt2.nth(1).fill("Pottenstein"); opt2.nth(2).fill("250"); opt2.nth(3).fill("climbing, beer")
    org.fill("#name", "David")
    org.fill("#expected", "2")
    org.fill("#tz", "Europe/Vienna")
    shot(org, "02-create-filled")
    org.click("button[type=submit]")
    expect(org.locator("#done")).to_be_visible()
    invite = org.input_value("#inviteUrl")
    shot(org, "03-created")
    org.click("#openPlan")
    expect(org.locator("#planTitle")).to_have_text("Climbing weekend")
    assert "#t=" not in org.url, "token must be removed from the address bar"
    # Organizer blocks the first weekend
    for d in ["2026-11-06", "2026-11-07", "2026-11-08"]:
        org.click(f'.day[data-date="{d}"]')
    org.click('#must .chip[data-tag="climbing"]')
    org.fill("#origin", "Vienna")
    shot(org, "04-answers")
    org.click("#saveBtn")
    expect(org.locator("#nextStep")).to_contain_text("Share the invite link")

    friend = browser.new_context(**phone).new_page()
    friend.on("pageerror", lambda e: errors.append(str(e)))
    friend.goto(invite)
    expect(friend.locator("#joinTitle")).to_have_text("Climbing weekend")
    shot(friend, "05-join")
    friend.fill("#joinName", "Anna")
    friend.click("#joinForm button[type=submit]")
    expect(friend.locator("#answers")).to_be_visible()
    for d in ["2026-11-20", "2026-11-21", "2026-11-22"]:
        friend.click(f'.day[data-date="{d}"]')
    friend.fill("#budget", "300")
    friend.click('#veto .chip[data-tag="lake"]')
    friend.click("#saveBtn")
    # expectedParticipants=2 -> auto proposals
    expect(friend.locator("#voting")).to_be_visible()
    shot(friend, "06-proposals")
    first = friend.locator("#proposals .proposal").first
    expect(first).to_contain_text("Frankenjura")
    friend.click("#btnVote")
    expect(friend.locator("#voteErr")).to_contain_text("answer all proposals")
    first.locator("button.yes").click()
    for i in range(1, friend.locator("#proposals .proposal").count()):
        friend.locator("#proposals .proposal").nth(i).locator("button.no").click()
    friend.click("#btnVote")
    expect(friend.locator("#nextStep")).to_contain_text("You voted")

    org.reload()
    expect(org.locator("#voting")).to_be_visible()
    org.locator("#proposals .proposal").first.locator("button.yes").click()
    for i in range(1, org.locator("#proposals .proposal").count()):
        org.locator("#proposals .proposal").nth(i).locator("button.no").click()
    org.click("#btnVote")
    expect(org.locator("#agreed")).to_be_visible()
    shot(org, "07-agreed-organizer")
    expect(org.locator("#tasks li")).to_have_count(5)

    friend.reload()
    expect(friend.locator("#agreed")).to_be_visible()
    friend.locator("#tasks li", has_text="Book your travel").locator("input[type=checkbox]").check()
    expect(friend.locator("#tasks li.done")).to_have_count(1)
    shot(friend, "08-agreed-friend")

    org.goto(BASE + "/connect")
    shot(org, "09-connect")
    assert not errors, errors
    browser.close()
    print("UI journey OK, screenshots in", SHOTS)
