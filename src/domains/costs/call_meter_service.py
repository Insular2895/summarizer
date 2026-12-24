"""Le passage obligé de chaque requête réelle : réserver, envoyer, rapprocher.

Une répétition est une requête de plus. Une panne après l'envoi garde le montant maximal :
on ne sait pas si le fournisseur a facturé.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator, Mapping
from contextlib import contextmanager, suppress
from dataclasses import dataclass, replace
from datetime import datetime
from uuid import uuid4

from src.domains.costs.cost_contract import (
    CallRecord,
    CallRequest,
    CostLimits,
    CostRefusedError,
    Price,
    TokenUsage,
    UsageLedger,
)
from src.domains.costs.limit_rules import refuse_over_limit, require_affordable, unknown_price
from src.domains.costs.price_rules import cost_usd, maximum_cost_usd, price_from

NOTHING = TokenUsage(0, 0)


@dataclass
class OpenCall:
    """Ce que l'adaptateur apprend du fournisseur pendant l'appel."""

    usage: TokenUsage | None = None

    def used(self, usage: TokenUsage) -> None:
        self.usage = usage

    def rejected(self) -> None:
        """Le fournisseur a refusé la demande sans la traiter."""
        self.usage = NOTHING


class CallMeter:
    def __init__(
        self,
        ledger: UsageLedger,
        prices: Mapping[str, object],
        limits: CostLimits,
        clock: Callable[[], datetime],
        *,
        max_requests: int | None = None,
    ) -> None:
        self.ledger, self.prices, self.limits, self.clock = ledger, prices, limits, clock
        self.max_requests = max_requests
        self.requests = 0
        self.spent_usd = 0.0
        self._parent: CallMeter | None = None

    def limited(self, max_requests: int) -> CallMeter:
        """Même journal et même budget, avec une limite de requêtes à part."""
        meter = CallMeter(
            self.ledger, self.prices, self.limits, self.clock, max_requests=max_requests
        )
        meter._parent = self
        return meter

    def _add(self, cost: float) -> None:
        self.spent_usd += cost
        if self._parent is not None:
            self._parent._add(cost)

    @contextmanager
    def attempt(self, request: CallRequest, *, local: bool = False) -> Iterator[OpenCall]:
        """`local` : un modèle sur cette machine, qui ne facture rien."""
        price = Price(0, 0) if local else price_from(self.prices, request.model)
        if price is None:
            raise unknown_price(request.model)
        require_affordable(price.free, self.limits)
        if self.max_requests is not None and self.requests >= self.max_requests:
            raise CostRefusedError(
                f"Appel IA non envoyé : limite de {self.max_requests} requêtes atteinte."
            )
        reserved = self._reserve(request, price)
        self.requests += 1
        call = OpenCall()
        try:
            yield call
        except BaseException as error:
            self._settle(reserved, price, call.usage, status="failed", error=str(error))
            raise
        self._settle(reserved, price, call.usage, status="success", error=None)

    def _reserve(self, request: CallRequest, price: Price) -> CallRecord:
        now = self.clock().isoformat()
        cost = maximum_cost_usd(price, request)
        record = CallRecord(
            timestamp=now,
            model=request.model,
            operation=request.operation,
            input_tokens=request.max_input_tokens,
            output_tokens=request.max_output_tokens,
            max_output_tokens=request.max_output_tokens,
            status="reserved",
            estimated_cost_usd=cost,
            provider=request.provider,
            call_id=uuid4().hex,
        )

        def check(records: list[CallRecord]) -> None:
            priced = [self._priced(item) for item in records]
            refuse_over_limit(priced, request, cost, self.limits, now)

        try:
            self.ledger.reserve(record, check)
        except (OSError, ValueError) as error:
            if not price.free:
                raise CostRefusedError(
                    f"Appel IA non envoyé : le journal des dépenses est inutilisable ({error})."
                ) from error
        return record

    def _priced(self, record: CallRecord) -> CallRecord:
        """Une ancienne ligne sans montant prend le prix déclaré aujourd'hui."""
        price = price_from(self.prices, record.model)
        if record.estimated_cost_usd is not None or price is None:
            return record
        usage = TokenUsage(record.input_tokens, record.output_tokens)
        return replace(record, estimated_cost_usd=cost_usd(price, usage))

    def _settle(
        self,
        reserved: CallRecord,
        price: Price,
        usage: TokenUsage | None,
        *,
        status: str,
        error: str | None,
    ) -> None:
        usage = usage or TokenUsage(reserved.input_tokens, reserved.output_tokens)
        self._add(cost_usd(price, usage))
        # Sans cette écriture, la réservation reste comptée au maximum : le budget reste sûr.
        with suppress(OSError):
            self.ledger.settle(
                replace(
                    reserved,
                    input_tokens=usage.input_tokens,
                    output_tokens=usage.output_tokens,
                    estimated_cost_usd=cost_usd(price, usage),
                    status=status,
                    error=error,
                )
            )
