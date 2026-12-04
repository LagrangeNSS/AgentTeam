// Session follow and the team feed read AgentTeam, not the DSH event stream.
import { openAgentTeamFeed, openSessionPoll } from '../../../ds-bot/src/client/agentteam-bridge.js'

export function openFeed(onEvent) {
  return openAgentTeamFeed(onEvent)
}

export function openSessionFollow(request, onEvent) {
  return openSessionPoll(request, onEvent)
}
