import { UserAvatar } from './UserAvatar'

type VsMatchFaceoffProps = {
  yourAvatarUrl: string | null
  opponentAvatarUrl: string | null
}

export function VsMatchFaceoff({
  yourAvatarUrl,
  opponentAvatarUrl,
}: VsMatchFaceoffProps) {
  return (
    <div className="vs-faceoff" aria-hidden>
      <div className="vs-faceoff__lane">
        <UserAvatar
          className="vs-faceoff__avatar vs-faceoff__avatar--you"
          avatarUrl={yourAvatarUrl}
          iconSize={36}
        />
        <span className="vs-faceoff__vs">VS</span>
        <UserAvatar
          className="vs-faceoff__avatar vs-faceoff__avatar--foe"
          avatarUrl={opponentAvatarUrl}
          iconSize={36}
        />
      </div>
    </div>
  )
}