import { UserAvatar } from './UserAvatar'

export type VsFaceoffPlayer = {
  avatarUrl: string | null
  displayName: string
  elo: number
}

type VsMatchFaceoffProps = {
  you: VsFaceoffPlayer
  opponent: VsFaceoffPlayer
}

export function VsMatchFaceoff({ you, opponent }: VsMatchFaceoffProps) {
  return (
    <div className="vs-faceoff">
      <div className="vs-faceoff__lane">
        <div className="vs-faceoff__side vs-faceoff__side--you">
          <UserAvatar
            className="vs-faceoff__avatar vs-faceoff__avatar--you"
            avatarUrl={you.avatarUrl}
            iconSize={36}
          />
          <div className="vs-faceoff__meta">
            <p className="vs-faceoff__name">{you.displayName}</p>
            <p className="vs-faceoff__elo">{you.elo.toLocaleString()} Elo</p>
          </div>
        </div>
        <span className="vs-faceoff__vs" aria-hidden>
          VS
        </span>
        <div className="vs-faceoff__side vs-faceoff__side--foe">
          <UserAvatar
            className="vs-faceoff__avatar vs-faceoff__avatar--foe"
            avatarUrl={opponent.avatarUrl}
            iconSize={36}
          />
          <div className="vs-faceoff__meta">
            <p className="vs-faceoff__name">{opponent.displayName}</p>
            <p className="vs-faceoff__elo">{opponent.elo.toLocaleString()} Elo</p>
          </div>
        </div>
      </div>
    </div>
  )
}