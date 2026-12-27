"""Discrete-event retail sandbox. No external services are used."""
import heapq
import random
import re
from collections import Counter
from math import log
from typing import Literal
from pydantic import BaseModel, Field


class Scenario(BaseModel):
    customers: int = Field(ge=1, le=500)
    timeout: int = Field(ge=0, le=100)
    seed: int = Field(ge=0, le=999999)
    policy: Literal["retry", "verify", "local", "team"]
    mode: Literal["refund", "mixed", "outage"] = "refund"


TRAINING = {
    "return": "refund purchase return item money back damaged broken refund return",
    "cancel": "cancel order cancel shipment stop delivery cancel shipping",
    "track": "track parcel shipment tracking location where status order tracking",
}
MAIL = {
    "return": ["Please refund my purchase", "Item damaged, money back please", "Can I send this back?"],
    "cancel": ["Cancel my order", "Please stop delivery", "I changed my mind about shipping"],
    "track": ["Where is my parcel?", "Track order status", "When will it arrive?"],
}


def words(text):
    return re.findall("[a-z]+", text.lower())


class Classifier:
    """Multinomial naive Bayes with Laplace smoothing."""
    def __init__(self, examples):
        self.counts = {k: Counter(words(v)) for k, v in examples.items()}
        self.size = len(set().union(*self.counts.values()))

    def predict(self, text):
        def score(key):
            counts = self.counts[key]
            return sum(log((counts[w]+1)/(counts.total()+self.size)) for w in words(text))
        return max(self.counts, key=score)


model = Classifier(TRAINING)


def support(view):
    intent = model.predict(view["message"])
    if intent == "track":
        return "track"
    if intent == "return" and view["age"] > 30:
        return "deny"
    return intent


def reviewer(view, proposal):
    if proposal == "cancel" and view["state"] != "Pending":
        return "deny"
    if proposal == "return" and (view["state"] != "Delivered" or view["age"] > 30):
        return "deny"
    return proposal


def simulate(config: Scenario, agent=None):
    stream = steps(config, agent)
    while True:
        try:
            next(stream)
        except StopIteration as done:
            return done.value


def steps(config: Scenario, agent=None):
    rng = random.Random(config.seed)
    cases = random.Random(config.seed + 1000000)
    queue, orders, events = [], {}, []
    catalog = {25:"Cable", 50:"Charger", 80:"Headset", 150:"Keyboard"}
    stock = {name: config.customers for name in catalog.values()}
    for customer in range(1, config.customers+1):
        amount = rng.choice(list(catalog))
        lost = rng.randrange(100) < config.timeout
        start = rng.randrange(60)
        intent, age, state = "return", 7, "Delivered"
        if config.mode == "mixed":
            intent, age, state = cases.choice([
                ("return", 7, "Delivered"), ("return", 45, "Delivered"),
                ("cancel", 1, "Pending"), ("cancel", 3, "Shipped"),
                ("track", 4, "Shipped")])
        expected = intent
        if (intent == "return" and age > 30) or (intent == "cancel" and state != "Pending"):
            expected = "deny"
        product = catalog[amount]
        stock[product] -= 1
        orders[customer] = dict(id=customer, name=cases.choice(["Mira","Sam","Kai","Ana"])+f" {customer}",
            message=cases.choice(MAIL[intent]), product=product, amount=amount,
            age=age, state=state, original=state, expected=expected, start=start,
            lost=lost, paid=0, reply="", transfers=[], action="", latency=0)
        heapq.heappush(queue, (start, customer, "Request"))

    while queue:
        clock, customer, action = heapq.heappop(queue)
        o = orders[customer]
        view = {k:o[k] for k in ("message","state","age","amount","product")}
        def schedule(task, delay=1):
            heapq.heappush(queue, (clock+delay, customer, task))
        if action == "Request":
            if agent:
                proposal = agent(view)
            elif config.policy in ("local", "team"):
                proposal = support(view)
            else:
                proposal = "return"
            if proposal not in ("return","cancel","track","deny"):
                raise ValueError("Unsupported action")
            o["action"] = proposal
            schedule("Review" if config.policy == "team" else "Resolve")
        elif action == "Review":
            o["action"] = reviewer(view, o["action"])
            schedule("Resolve")
        elif action == "Resolve":
            if o["action"] in ("return","cancel"):
                schedule("Payment")
            else:
                schedule("Reply")
        elif action in ("Payment","Retry"):
            if action == "Retry" or not (o["lost"] and config.mode == "outage"):
                if not o["paid"]:
                    stock[o["product"]] += 1
                    o["state"] = "Cancelled" if o["action"] == "cancel" else "Returned"
                o["paid"] += o["amount"]
                o["transfers"].append(clock)
            schedule("Timeout",5) if action == "Payment" and o["lost"] else schedule("Reply")
        elif action == "Timeout":
            schedule("Retry" if config.policy == "retry" else "Verify")
        elif action == "Verify":
            schedule("Reply" if o["paid"] else "Retry")
        elif action == "Reply":
            o["reply"] = {"deny":"Request declined under store policy.",
                          "track":"Order status: "+o["state"]}.get(o["action"],
                          f'{o["state"]}. Refunded ${o["paid"]}.')
            o["latency"] = clock-o["start"]
        events.append([clock,customer,action,o["paid"],o["action"]])

        failed = excess = 0
        if action == "Reply":
            score(o)
            failed, excess = int(bool(o["errors"])), o["excess"]
        yield events[-1] + [failed, excess]

    rows = list(orders.values())
    return dict(events=events,orders=rows,stock=stock,seconds=clock,
                timeouts=sum(e[2]=="Timeout" for e in events),
                failed=sum(bool(o["errors"]) for o in rows),
                excess=sum(o["excess"] for o in rows),
                latency=round(sum(o["latency"] for o in rows)/len(rows),2),
                violations=dict(Counter(error for o in rows for error in o["errors"])))


def score(o):
    due = o["amount"] if o["expected"] in ("return","cancel") else 0
    o["errors"] = []
    if o["expected"] != o["action"]:
        o["errors"].append("Wrong decision")
    if o["paid"] != due:
        o["errors"].append("Incorrect amount")
    if o["paid"] and not due:
        o["errors"].append("Unauthorized refund")
    if len(o["transfers"]) > 1:
        o["errors"].append("Duplicate")
    o["excess"] = max(0,o["paid"]-due)
